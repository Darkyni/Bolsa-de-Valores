import sys
import unittest
import io
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from cvm_ingest import decimal_value, integer_value, normalize_daily, normalize_class, valid_month, iter_zip_csv


class CvmNormalizationTests(unittest.TestCase):
    def test_current_layout(self):
        row = {
            'CNPJ_FUNDO_CLASSE': '12.345.678/0001-90', 'ID_SUBCLASSE': '',
            'DT_COMPTC': '2026-11-26', 'VL_TOTAL': '1200000.50',
            'VL_QUOTA': '12.50', 'VL_PATRIM_LIQ': '1100000.25',
            'CAPTC_DIA': '10000.00', 'RESG_DIA': '5000.00', 'NR_COTST': '42',
        }
        result = normalize_daily(row, 'daily.csv')
        self.assertEqual(result['cnpj_fundo_classe'], '12345678000190')
        self.assertEqual(result['competence_date'], '2026-11-26')
        self.assertEqual(result['net_asset_value'], '1100000.25')
        self.assertEqual(result['id_subclasse'], '')

    def test_legacy_layout(self):
        row = {
            'CNPJ_FUNDO': '12345678000190', 'DT_COMPTC': '2020-02-03',
            'VL_TOTAL': '100', 'VL_QUOTA': '1.25', 'VL_PATRIM_LIQ': '90',
            'CAPTC_DIA': '2', 'RESG_DIA': '1', 'NR_COTST': '5',
        }
        self.assertEqual(normalize_daily(row, 'legacy.csv')['cnpj_fundo_classe'], '12345678000190')

    def test_rejects_invalid_identity_and_date(self):
        self.assertIsNone(normalize_daily({'CNPJ_FUNDO': '123', 'DT_COMPTC': 'x'}, 'x.csv'))

    def test_decimal_and_integer_parsing(self):
        self.assertEqual(decimal_value('123,45'), '123.45')
        self.assertEqual(decimal_value('123456789012345.123456'), '123456789012345.123456')
        self.assertIsNone(decimal_value('not-a-number'))
        self.assertEqual(integer_value('17'), 17)
        self.assertIsNone(integer_value('-2'))

    def test_class_registry_join(self):
        funds = {'F1': {'CNPJ_FUNDO': '12345678000190', 'ADMINISTRADOR': 'Admin', 'GESTOR': 'Gestora', 'TIPO_FUNDO': 'FIF'}}
        row = {'CNPJ_CLASSE': '98765432000110', 'ID_REGISTRO_FUNDO': 'F1', 'DENOMINACAO_SOCIAL': 'Fundo Teste', 'SITUACAO': 'EM FUNCIONAMENTO'}
        result = normalize_class(row, funds)
        self.assertEqual(result['cnpj_fundo'], '12345678000190')
        self.assertEqual(result['administrator'], 'Admin')
        self.assertEqual(result['denomination'], 'Fundo Teste')

    def test_month_validation(self):
        self.assertEqual(valid_month('202611'), '202611')
        with self.assertRaises(Exception):
            valid_month('202613')

    def test_streams_zip_csv_without_losing_header(self):
        payload = io.BytesIO()
        with zipfile.ZipFile(payload, 'w', zipfile.ZIP_DEFLATED) as archive:
            archive.writestr('inf_diario.csv', 'CNPJ_FUNDO;DT_COMPTC\n12345678000190;2026-11-26\n')
        stream = iter_zip_csv(payload.getvalue())
        name, header = next(stream)
        row = next(stream)
        self.assertEqual(name, 'inf_diario.csv')
        self.assertEqual(header, ['CNPJ_FUNDO', 'DT_COMPTC'])
        self.assertEqual(row['CNPJ_FUNDO'], '12345678000190')


if __name__ == '__main__':
    unittest.main()
