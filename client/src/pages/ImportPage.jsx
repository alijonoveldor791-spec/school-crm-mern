import React, { useState } from 'react';
import ExcelJS from 'exceljs';
import { CheckCircle2, Download, FileSpreadsheet, Upload } from 'lucide-react';
import { useFeedback } from '../context/FeedbackContext';
import {
  AlertBanner,
  Button,
  Card,
  EmptyState,
  SectionHeader,
  inputCls
} from '../components/ui/Primitives';
import { api } from '../utils/api';

const TEMPLATES = {
  groups: { label: 'Guruhlar', headers: ['name'], sample: [['5-A']] },
  students: {
    label: 'O‘quvchilar',
    headers: ['name', 'grade', 'birth', 'certificate', 'tariff', 'residence'],
    sample: [['Karimov Jasur', '5-A', '2014-05-12', 'I-TN 1234567', '2500000', 'commuter']]
  },
  teachers: {
    label: 'O‘qituvchilar',
    headers: ['name', 'base', 'hours', 'norm', 'bonus', 'deduction'],
    sample: [['Alimov Sardor', '4000000', '18', '18', '300000', '0']]
  }
};

export default function ImportPage({ data, activeBranch, onImported, offline }) {
  const { confirmAction, notify } = useFeedback();
  const [branchId, setBranchId] = useState(activeBranch || '');
  const [type, setType] = useState('students');
  const [previewRows, setPreviewRows] = useState([]);
  const [headers, setHeaders] = useState([]);
  const [fileName, setFileName] = useState('');

  const downloadTemplate = (key) => {
    const tpl = TEMPLATES[key];
    confirmAction({
      title: 'Excel shablonini yuklab olish',
      description: `${tpl.label} uchun namuna .xlsx shablon yuklab olinsinmi?`,
      summary: [{ label: 'Ustunlar', value: tpl.headers.join(', ') }],
      confirmLabel: 'Yuklab olish',
      logAction: `${tpl.label} Excel shabloni yuklandi`,
      onConfirm: async () => {
        const wb = new ExcelJS.Workbook();
        const ws = wb.addWorksheet(key);
        ws.addRow(tpl.headers);
        tpl.sample.forEach((r) => ws.addRow(r));
        const buf = await wb.xlsx.writeBuffer();
        const url = URL.createObjectURL(new Blob([buf]));
        const a = document.createElement('a');
        a.href = url;
        a.download = `${key}_shablon.xlsx`;
        a.click();
        URL.revokeObjectURL(url);
      }
    });
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(await file.arrayBuffer());
      const ws = wb.worksheets[0];
      if (!ws) throw new Error('Excel varag‘i topilmadi');
      const hdrs = ws
        .getRow(1)
        .values.slice(1)
        .map((v) => String(v || '').trim());
      const parsed = [];
      ws.eachRow((row, idx) => {
        if (idx > 1) {
          const obj = Object.fromEntries(hdrs.map((h, j) => [h, row.getCell(j + 1).text.trim()]));
          if (Object.values(obj).some(Boolean)) parsed.push(obj);
        }
      });
      if (!parsed.length) throw new Error('Faylda ma’lumot qatorlari topilmadi');
      if (parsed.length > 1000) throw new Error('Bir yuklashda maksimal 1000 qator ruxsat etiladi');
      setHeaders(hdrs);
      setPreviewRows(parsed);
      setFileName(file.name);
      notify({ type: 'info', title: 'Fayl o‘qildi', message: `${parsed.length} ta qator tekshirishga tayyor.` });
    } catch (err) {
      setPreviewRows([]);
      setHeaders([]);
      setFileName('');
      notify({ type: 'error', title: 'Faylni o‘qishda xatolik', message: err.message });
    }
  };

  const commitImport = () => {
    if (!branchId) {
      notify({ type: 'error', title: 'Filial tanlanmagan', message: 'Avval filialni tanlang.' });
      return;
    }
    const bName = data.branches.find((b) => b._id === branchId)?.name || '—';
    confirmAction({
      title: 'Excel importni tasdiqlash',
      description: 'Barcha qatorlar bitta tranzaksiyada bazaga yoziladi (xato chiqsa rollback bajariladi).',
      summary: [
        { label: 'Filial', value: bName },
        { label: 'Turi', value: TEMPLATES[type].label },
        { label: 'Qatorlar soni', value: `${previewRows.length} ta` },
        { label: 'Fayl', value: fileName }
      ],
      confirmLabel: 'Tasdiqlash',
      logAction: `Excel import (${TEMPLATES[type].label})`,
      onConfirm: async () => {
        await api('import', { branch: branchId, type, rows: previewRows });
        setPreviewRows([]);
        setHeaders([]);
        setFileName('');
        await onImported();
      }
    });
  };

  const expectedHeaders = TEMPLATES[type].headers;
  const missingHeaders = expectedHeaders.filter((h) => !headers.includes(h));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <Card className="lg:col-span-5 p-6 space-y-5">
        <SectionHeader
          title="1. Shablon va fayl tanlash"
          subtitle="Avval guruhlarni, so‘ng o‘quvchi va o‘qituvchilarni yuklang"
        />

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Filial</label>
            <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className={inputCls}>
              <option value="">Filial tanlang</option>
              {data.branches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Import turi</label>
            <select
              value={type}
              onChange={(e) => {
                setType(e.target.value);
                setPreviewRows([]);
                setHeaders([]);
                setFileName('');
              }}
              className={inputCls}
            >
              {Object.entries(TEMPLATES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Excel fayl (.xlsx, 1000 qatorgacha)
            </label>
            <label className="flex items-center justify-center gap-2.5 h-24 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-navy dark:hover:border-gold bg-slate-50/70 dark:bg-[#0B1524] cursor-pointer px-4 text-center transition-colors">
              <Upload className="w-4 h-4 text-slate-500 shrink-0" />
              <span className="text-xs text-slate-600 dark:text-slate-300 truncate">
                {fileName || 'Faylni tanlash uchun bosing (.xlsx)'}
              </span>
              <input type="file" accept=".xlsx" onChange={handleFile} className="hidden" />
            </label>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">Shablonlarni yuklab olish:</p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(TEMPLATES).map(([k, v]) => (
              <Button key={k} variant="secondary" type="button" onClick={() => downloadTemplate(k)}>
                <Download className="w-3.5 h-3.5" />
                <span>{v.label}</span>
              </Button>
            ))}
          </div>
        </div>
      </Card>

      <Card className="lg:col-span-7 p-6 flex flex-col">
        <SectionHeader
          title="2. Tekshirish (Preview) va tasdiqlash"
          subtitle={
            previewRows.length
              ? `${previewRows.length} ta qator aniqlandi`
              : 'Yuklangan fayl ustunlari shu yerda ko‘rinadi'
          }
          action={
            previewRows.length > 0 && (
              <Button type="button" disabled={offline || !branchId} onClick={commitImport}>
                <CheckCircle2 className="w-4 h-4" />
                <span>Importni tasdiqlash</span>
              </Button>
            )
          }
        />

        {missingHeaders.length > 0 && previewRows.length > 0 && (
          <div className="mt-4">
            <AlertBanner
              type="warning"
              message={`Kutilgan ustunlar topilmadi: ${missingHeaders.join(', ')}.`}
            />
          </div>
        )}

        <div className="mt-4 flex-1">
          {previewRows.length ? (
            <div className="overflow-x-auto max-h-[420px]">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2 pr-3 text-left font-mono">#</th>
                    {headers.map((h) => (
                      <th key={h} className="py-2 px-3 text-left font-medium whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {previewRows.slice(0, 50).map((row, idx) => (
                    <tr key={idx}>
                      <td className="py-2 pr-3 font-mono tabular-nums text-slate-400">{idx + 1}</td>
                      {headers.map((h) => (
                        <td key={h} className="py-2 px-3 whitespace-nowrap font-mono">
                          {row[h] || '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon={FileSpreadsheet}
              title="Hali fayl tanlanmagan"
              description={`Kerakli ustunlar (${TEMPLATES[type].label}): ${expectedHeaders.join(', ')}`}
            />
          )}
        </div>
      </Card>
    </div>
  );
}
