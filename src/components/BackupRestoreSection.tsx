import React, { useRef } from 'react';
import { Download, Sparkles, Trash2, Upload } from 'lucide-react';
import type { SplitSpinBackup } from '../types';
import { validateBackupPayload } from '../utils/currency';

interface BackupRestoreSectionProps {
  onLoadSample: () => void;
  onExportBackup: () => void;
  onRequestImport: (backup: SplitSpinBackup) => void;
  onRequestClearAll: () => void;
  onToast: (message: string, variant?: 'success' | 'error') => void;
}

export const BackupRestoreSection: React.FC<BackupRestoreSectionProps> = ({
  onLoadSample,
  onExportBackup,
  onRequestImport,
  onRequestClearAll,
  onToast,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const result = validateBackupPayload(parsed);
        if (!result.valid) {
          onToast(result.error, 'error');
          return;
        }
        onRequestImport(result.data);
      } catch {
        onToast('Invalid JSON file. Please choose a valid SplitSpin backup.', 'error');
      }
    };
    reader.onerror = () => {
      onToast('Could not read the selected file.', 'error');
    };
    reader.readAsText(file);
  };

  return (
    <section
      aria-label="Backup and Sample Data"
      className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm p-4 sm:p-5"
    >
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Data Safety &amp; Backup
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Everything saves automatically in your browser. Export a JSON backup anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onLoadSample}
            className="min-h-[44px] px-3.5 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950/70 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Load Sample Trip Data
          </button>

          <button
            type="button"
            onClick={onExportBackup}
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export Backup (.json)
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Import Backup (.json)
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={onRequestClearAll}
            className="min-h-[44px] px-3.5 rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            Clear All Data
          </button>
        </div>
      </div>
    </section>
  );
};
