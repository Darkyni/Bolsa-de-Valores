#!/usr/bin/env python3
"""Idempotent CVM open-data ingestion worker.

Downloads the official monthly Informe Diário ZIP and the current fund/class
registry ZIP, validates layouts, normalizes legacy/current identifiers, and
upserts records into Supabase using the service-role key (server-side only).
"""
from __future__ import annotations

import argparse
import csv
import io
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from datetime import date, datetime, timezone
from decimal import Decimal, InvalidOperation
from typing import Any, Iterable

BASE = "https://dados.cvm.gov.br/dados/FI"
DAILY_REQUIRED = {"DT_COMPTC", "VL_TOTAL", "VL_QUOTA", "VL_PATRIM_LIQ", "CAPTC_DIA", "RESG_DIA", "NR_COTST"}


def http_get(url: str, timeout: int = 90) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": "FinanceIntelligencePlatform/0.6 (CVM open-data ingestion)"})
    with urllib.request.urlopen(request, timeout=timeout) as response:
        if response.status != 200:
            raise RuntimeError(f"Download falhou: HTTP {response.status} — {url}")
        return response.read()


def iter_zip_csv(payload: bytes, preferred: str | None = None):
    """Yield (member name, header) followed by rows without materializing a huge CSV."""
    with zipfile.ZipFile(io.BytesIO(payload)) as archive:
        candidates = [n for n in archive.namelist() if n.lower().endswith(".csv")]
        if preferred:
            matches = [n for n in candidates if n.rsplit("/", 1)[-1].lower() == preferred.lower()]
            if matches:
                candidates = matches
        if len(candidates) != 1:
            raise ValueError(f"Esperado um CSV no ZIP ({preferred or 'arquivo diário'}); encontrados: {candidates[:8]}")
        name = candidates[0]
        with archive.open(name, "r") as sample_stream:
            sample = sample_stream.read(65536)
        try:
            sample.decode("utf-8-sig")
            encoding = "utf-8-sig"
        except UnicodeDecodeError:
            encoding = "latin-1"
        with archive.open(name, "r") as raw:
            wrapper = io.TextIOWrapper(raw, encoding=encoding, newline="")
            reader = csv.DictReader(wrapper, delimiter=";")
            if not reader.fieldnames:
                raise ValueError("CSV sem cabeçalho")
            yield name, reader.fieldnames
            for row in reader:
                yield row


def clean(value: Any) -> str | None:
    if value is None:
        return None
    result = str(value).strip().strip('"')
    return result if result and result.lower() not in {"nan", "null", "none", "-"} else None


def decimal_value(value: Any) -> str | None:
    """Return an exact decimal string; never round financial values through binary float."""
    raw = clean(value)
    if raw is None:
        return None
    normalized = raw.replace(" ", "")
    if "," in normalized and "." not in normalized:
        normalized = normalized.replace(",", ".")
    try:
        number = Decimal(normalized)
        if not number.is_finite():
            return None
        return format(number, "f")
    except InvalidOperation:
        return None


def integer_value(value: Any) -> int | None:
    number = decimal_value(value)
    if number is None:
        return None
    try:
        parsed = Decimal(number)
        return int(parsed) if parsed >= 0 and parsed == parsed.to_integral_value() else None
    except InvalidOperation:
        return None


def normalize_daily(row: dict[str, str], source_file: str, run_id: str | None = None) -> dict[str, Any] | None:
    keys = {str(k).strip().upper(): v for k, v in row.items() if k}
    cnpj = clean(keys.get("CNPJ_FUNDO_CLASSE")) or clean(keys.get("CNPJ_FUNDO"))
    competence = clean(keys.get("DT_COMPTC"))
    if not cnpj or not re.fullmatch(r"\d{14}", re.sub(r"\D", "", cnpj)) or not competence:
        return None
    cnpj = re.sub(r"\D", "", cnpj)
    try:
        parsed_date = datetime.strptime(competence[:10], "%Y-%m-%d").date()
    except ValueError:
        try:
            parsed_date = datetime.strptime(competence, "%d/%m/%Y").date()
        except ValueError:
            return None
    subclass = clean(keys.get("ID_SUBCLASSE")) or ""
    result = {
        "cnpj_fundo_classe": cnpj,
        "id_subclasse": subclass,
        "competence_date": parsed_date.isoformat(),
        "total_portfolio_value": decimal_value(keys.get("VL_TOTAL")),
        "net_asset_value": decimal_value(keys.get("VL_PATRIM_LIQ")),
        "quota_value": decimal_value(keys.get("VL_QUOTA")),
        "subscriptions": decimal_value(keys.get("CAPTC_DIA")),
        "redemptions": decimal_value(keys.get("RESG_DIA")),
        "investor_count": integer_value(keys.get("NR_COTST")),
        "source_id": "cvm_fi_daily",
        "source_file": source_file,
    }
    if run_id:
        result["ingestion_run_id"] = run_id
    # Negative/zero quota values can occur in source data; preserve raw observations,
    # but downstream return analytics must apply separate quality filters.
    return result


def normalize_class(row: dict[str, str], funds_by_id: dict[str, dict[str, str]]) -> dict[str, Any] | None:
    keys = {str(k).strip().upper(): v for k, v in row.items() if k}
    cnpj_class = clean(keys.get("CNPJ_CLASSE")) or clean(keys.get("CNPJ_FUNDO_CLASSE"))
    cnpj_class = re.sub(r"\D", "", cnpj_class or "")
    if not re.fullmatch(r"\d{14}", cnpj_class):
        return None
    fund_id = clean(keys.get("ID_REGISTRO_FUNDO")) or ""
    fund = funds_by_id.get(fund_id, {})
    raw = dict(row)
    return {
        "cnpj_classe": cnpj_class,
        "cnpj_fundo": re.sub(r"\D", "", clean(fund.get("CNPJ_FUNDO")) or "") or None,
        "id_registro_fundo": fund_id or None,
        "id_registro_classe": clean(keys.get("ID_REGISTRO_CLASSE")),
        "codigo_cvm": clean(keys.get("CODIGO_CVM")),
        "denomination": clean(keys.get("DENOMINACAO_SOCIAL")) or f"Classe {cnpj_class}",
        "fund_type": clean(fund.get("TIPO_FUNDO")),
        "class_type": clean(keys.get("TIPO_CLASSE")),
        "classification": clean(keys.get("CLASSIFICACAO")),
        "situation": clean(keys.get("SITUACAO")),
        "administrator": clean(fund.get("ADMINISTRADOR")),
        "manager": clean(fund.get("GESTOR")),
        "source_updated_at": date.today().isoformat(),
        "raw_record": raw,
    }


class SupabaseREST:
    def __init__(self, url: str, key: str):
        self.base = url.rstrip("/") + "/rest/v1"
        self.key = key

    def request(self, method: str, path: str, payload: Any = None, prefer: str | None = None) -> bytes:
        headers = {"apikey": self.key, "Authorization": f"Bearer {self.key}", "Content-Type": "application/json"}
        if prefer:
            headers["Prefer"] = prefer
        body = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode() if payload is not None else None
        req = urllib.request.Request(self.base + path, data=body, headers=headers, method=method)
        for attempt in range(4):
            try:
                with urllib.request.urlopen(req, timeout=60) as response:
                    return response.read()
            except urllib.error.HTTPError as exc:
                detail = exc.read().decode("utf-8", "replace")[:1200]
                if exc.code in (429, 500, 502, 503, 504) and attempt < 3:
                    time.sleep(2 ** attempt)
                    continue
                raise RuntimeError(f"Supabase HTTP {exc.code}: {detail}") from exc
            except (urllib.error.URLError, TimeoutError) as exc:
                if attempt == 3:
                    raise RuntimeError(f"Falha de conexão Supabase: {exc}") from exc
                time.sleep(2 ** attempt)
        return b""

    def insert_run(self, source_id: str, source_reference: str) -> str:
        response = self.request("POST", "/ingestion_runs", [{"source_id": source_id, "status": "running", "source_reference": source_reference}], "return=representation")
        data = json.loads(response or b"[]")
        return data[0]["id"]

    def update_run(self, run_id: str, status: str, read: int, inserted: int, rejected: int, error: str | None = None) -> None:
        query = urllib.parse.urlencode({"id": f"eq.{run_id}"})
        self.request("PATCH", f"/ingestion_runs?{query}", [{"finished_at": datetime.now(timezone.utc).isoformat(), "status": status, "records_read": read, "records_inserted": inserted, "records_rejected": rejected, "error_summary": error}], "return=minimal")

    def upsert(self, table: str, rows: list[dict[str, Any]], conflict: str) -> None:
        if not rows:
            return
        query = urllib.parse.urlencode({"on_conflict": conflict})
        self.request("POST", f"/{table}?{query}", rows, "resolution=merge-duplicates,return=minimal")


def chunks(items: list[dict[str, Any]], size: int = 500) -> Iterable[list[dict[str, Any]]]:
    for offset in range(0, len(items), size):
        yield items[offset:offset + size]


def ingest_daily(client: SupabaseREST, month: str) -> dict[str, int]:
    url = f"{BASE}/DOC/INF_DIARIO/DADOS/inf_diario_fi_{month}.zip"
    run_id = client.insert_run("cvm_fi_daily", url)
    read = inserted = rejected = 0
    try:
        payload = http_get(url)
        stream = iter_zip_csv(payload)
        source_file, raw_header = next(stream)
        header = {str(k).strip().upper() for k in raw_header if k}
        if not DAILY_REQUIRED.issubset(header) or not ({"CNPJ_FUNDO", "CNPJ_FUNDO_CLASSE"} & header):
            raise ValueError(f"Layout CVM inesperado. Cabeçalho recebido: {sorted(header)}")
        # CVM can publish repeated business keys in historical files. Deduplicate
        # inside each PostgREST batch (PostgreSQL rejects affecting one row twice).
        batch: dict[tuple[str, str, str], dict[str, Any]] = {}
        for row in stream:
            read += 1
            normalized = normalize_daily(row, source_file, run_id)
            if normalized is None:
                rejected += 1
                continue
            key = (normalized["cnpj_fundo_classe"], normalized["id_subclasse"], normalized["competence_date"])
            batch[key] = normalized
            if len(batch) >= 2000:
                payload_batch = list(batch.values())
                client.upsert("cvm_fund_daily", payload_batch, "cnpj_fundo_classe,id_subclasse,competence_date")
                inserted += len(payload_batch)
                batch = {}
        if batch:
            payload_batch = list(batch.values())
            client.upsert("cvm_fund_daily", payload_batch, "cnpj_fundo_classe,id_subclasse,competence_date")
            inserted += len(payload_batch)
        if read == 0:
            raise ValueError("Arquivo diário sem registros")
        client.update_run(run_id, "partial" if rejected else "succeeded", read, inserted, rejected)
        return {"read": read, "inserted": inserted, "rejected": rejected}
    except Exception as exc:
        client.update_run(run_id, "failed", read, inserted, rejected, str(exc)[:1000])
        raise


def ingest_registry(client: SupabaseREST) -> dict[str, int]:
    url = f"{BASE}/CAD/DADOS/registro_fundo_classe.zip"
    run_id = client.insert_run("cvm_fi_registry", url)
    read = inserted = rejected = 0
    try:
        payload = http_get(url)
        with zipfile.ZipFile(io.BytesIO(payload)) as archive:
            names = archive.namelist()
            def load_named(suffix: str) -> list[dict[str, str]]:
                candidates = [n for n in names if n.lower().endswith(suffix.lower())]
                if not candidates:
                    raise ValueError(f"Arquivo {suffix} ausente no cadastro CVM; encontrados: {names[:12]}")
                raw = archive.read(candidates[0])
                for encoding in ("utf-8-sig", "latin-1"):
                    try:
                        return list(csv.DictReader(io.StringIO(raw.decode(encoding), newline=""), delimiter=";"))
                    except UnicodeDecodeError:
                        continue
                raise ValueError(f"Codificação inválida em {suffix}")
            funds = load_named("registro_fundo.csv")
            classes = load_named("registro_classe.csv")
        funds_by_id = {}
        for row in funds:
            keys = {str(k).strip().upper(): v for k, v in row.items() if k}
            key = clean(keys.get("ID_REGISTRO_FUNDO"))
            if key:
                funds_by_id[key] = {str(k).strip().upper(): clean(v) or "" for k, v in row.items() if k}
        read = len(classes)
        normalized = [normalize_class(row, funds_by_id) for row in classes]
        valid = [row for row in normalized if row]
        rejected = read - len(valid)
        for batch in chunks(valid):
            client.upsert("cvm_fund_classes", batch, "cnpj_classe")
            inserted += len(batch)
        client.update_run(run_id, "partial" if rejected else "succeeded", read, inserted, rejected)
        return {"read": read, "inserted": inserted, "rejected": rejected}
    except Exception as exc:
        client.update_run(run_id, "failed", read, inserted, rejected, str(exc)[:1000])
        raise


def valid_month(value: str) -> str:
    if not re.fullmatch(r"\d{6}", value):
        raise argparse.ArgumentTypeError("Informe o mês no formato AAAAMM")
    datetime.strptime(value, "%Y%m")
    return value


def main() -> int:
    parser = argparse.ArgumentParser(description="Ingestão dos dados abertos de fundos da CVM")
    parser.add_argument("--month", type=valid_month, default=date.today().strftime("%Y%m"), help="Mês do Informe Diário (AAAAMM); padrão: mês atual")
    parser.add_argument("--registry", action="store_true", help="Atualiza também o cadastro de fundos e classes")
    args = parser.parse_args()
    url, key = os.getenv("SUPABASE_URL"), os.getenv("SUPABASE_SERVICE_ROLE_KEY")
    if not url or not key:
        print("Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no ambiente. Nunca use a chave service role no navegador.", file=sys.stderr)
        return 2
    client = SupabaseREST(url, key)
    results = {"daily": ingest_daily(client, args.month)}
    if args.registry:
        results["registry"] = ingest_registry(client)
    print(json.dumps(results, ensure_ascii=False, indent=2))
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
