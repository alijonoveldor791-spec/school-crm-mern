import React, { useState } from 'react';
import ExcelJS from 'exceljs';
import { CheckCircle2, Download, FileSpreadsheet, Upload } from 'lucide-react';
import {
  AlertBanner,
  EmptyState,
  SectionHeader,
  Surface,
  btnPrimary,
  btnSecondary,
  inputCls
} from '../components/ui/Primitives';
import { api } from '../utils/api';

const TEMPLATES = {
  groups: {
    label: 'Guruhlar',
    headers: ['name'],
    sample: [['5-A']]
  },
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

export default function ImportPage({ data, activeBranch, onImported, onError, offline }) {
  const [branchId, setBranchId] = useState(activeBranch || '');
  const [type, setType] = useState('students');
  const [previewRows, setPreviewRows] = useState([]);
  const [headers, setHeaders] = useState([]);
  const [fileName, setFileName] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const downloadTemplate = async (key) => {
    const tpl = TEMPLATES[key];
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
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg('');
    onError('');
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
    } catch (err) {
      setPreviewRows([]);
      setHeaders([]);
      setFileName('');
      onError(err.message);
    }
  };

  const commitImport = async () => {
    if (!branchId) {
      onError('Avval filialni tanlang');
      return;
    }
    setBusy(true);
    onError('');
    setStatusMsg('');
    try {
      const res = await api('import', { branch: branchId, type, rows: previewRows });
      setStatusMsg(`${res.rows} ta qator muvaffaqiyatli yuklandi.`);
      setPreviewRows([]);
      setHeaders([]);
      setFileName('');
      await onImported();
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const expectedHeaders = TEMPLATES[type].headers;
  const missingHeaders = expectedHeaders.filter((h) => !headers.includes(h));

  return (
    <div className="space-y-6">
      {statusMsg && <AlertBanner type="success" message={statusMsg} onClose={() => setStatusMsg('')} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Surface className="lg:col-span-5 p-6 space-y-5">
          <SectionHeader
            title="1. Shablon va sozlamalar"
            subtitle="Avval guruhlarni, so‘ng o‘quvchi va o‘qituvchilarni yuklang"
          />

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Filial</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className={inputCls}
                required
              >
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
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">Namuna shablonlarni yuklab olish:</p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(TEMPLATES).map(([k, v]) => (
                <button key={k} type="button" onClick={() => downloadTemplate(k)} className={btnSecondary}>
                  <Download className="w-3.5 h-3.5" />
                  <span>{v.label}</span>
                </button>
              ))}
            </div>
          </div>
        </Surface>

        <Surface className="lg:col-span-7 p-6 flex flex-col">
          <SectionHeader
            title="2. Tekshirish (Preview) va tasdiqlash"
            subtitle={
              previewRows.length
                ? `${previewRows.length} ta qator aniqlandi · Xato chiqsa barcha qatorlar bekor qilinadi (rollback)`
                : 'Yuklangan fayl ustunlari va qatorlari shu yerda ko‘rinadi'
            }
            action={
              previewRows.length > 0 && (
                <button
                  type="button"
                  disabled={busy || offline || !branchId}
                  onClick={commitImport}
                  className={btnPrimary}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{busy ? 'Yuklanmoqda...' : 'Importni tasdiqlash'}</span>
                </button>
              )
            }
          />

          {missingHeaders.length > 0 && previewRows.length > 0 && (
            <div className="mt-4">
              <AlertBanner
                type="warning"
                message={`Kutilgan ustunlar topilmadi: ${missingHeaders.join(', ')}. Shablondagi ustun nomlarini tekshiring.`}
              />
            </div>
          )}

          <div className="mt-4 flex-1">
            {previewRows.length ? (
              <div className="overflow-x-auto max-h-[420px]">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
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
                      <tr key={idx} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30">
                        <td className="py-2 pr-3 font-mono tabular-nums text-slate-400">{idx + 1}</td>
                        {headers.map((h) => (
                          <td
                            key={h}
                            className="py-2 px-3 text-slate-800 dark:text-slate-200 whitespace-nowrap font-mono"
                          >
                            {row[h] || '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {previewRows.length > 50 && (
                  <p className="text-xs text-slate-500 mt-3">
                    Dastlabki 50 ta qator ko‘rsatildi (jami {previewRows.length} ta qator yuklanadi).
                  </p>
                )}
              </div>
            ) : (
              <EmptyState
                icon={FileSpreadsheet}
                title="Hali fayl tanlanmagan"
                description={`Kerakli ustunlar (${TEMPLATES[type].label}): ${expectedHeaders.join(', ')}`}
              />
            )}
          </div>
        </Surface>
      </div>
    </div>
  );
}
