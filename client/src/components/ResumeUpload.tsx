import { useRef } from 'react';
import { UploadCloud, Check, X } from 'lucide-react';

interface ResumeUploadProps {
    file: File | null;
    setFile: (f: File | null) => void;
    resumeText: string;
    setResumeText: (t: string) => void;
    showPaste: boolean;
    setShowPaste: (b: boolean) => void;
}

export default function ResumeUpload({
    file,
    setFile,
    resumeText,
    setResumeText,
    showPaste,
    setShowPaste,
}: ResumeUploadProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const f = e.target.files[0];
            setFile(f);
            setShowPaste(false);
            if (f.name.endsWith('.txt')) {
                const reader = new FileReader();
                reader.onload = (event) => setResumeText(event.target?.result as string);
                reader.readAsText(f);
            } else {
                setResumeText(`Extracted contents from ${f.name}...\n\n(Note: PDF parsing extraction simulation)`);
            }
        }
    };

    return (
        <div className="flex flex-col h-full">
            <h3 className="text-[14px] font-bold text-gray-900 mb-3 tracking-tight">1. Upload Resume</h3>

            {!file && !showPaste ? (
                <div
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 border border-dashed border-gray-300 rounded-xl p-6 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-slate-50 hover:border-indigo-400 transition-colors bg-[#FDFDFD]"
                >
                    <UploadCloud className="text-[#6C63FF] mb-2 font-light" strokeWidth={1.5} size={36} />
                    <p className="text-[13px] font-semibold text-gray-800">Drag & drop your file here</p>
                    <p className="text-[13px] font-semibold text-gray-800 mt-0.5">or click to browse</p>
                    <p className="text-[11px] text-gray-400 mt-3 font-medium">PDF, DOCX (Max. 10MB)</p>
                    <input type="file" className="hidden" ref={fileInputRef} onChange={handleFileUpload} accept=".pdf,.doc,.docx,.txt" />
                </div>
            ) : file ? (
                <div className="flex-1 flex flex-col justify-start">
                    <div className="border border-gray-200 rounded-lg p-3 relative bg-white flex items-center justify-between shadow-[0_2px_4px_rgba(0,0,0,0.02)]">
                        <div className="flex gap-3 items-center min-w-0 pr-6">
                            <div className="bg-red-500 text-white p-2 rounded shrink-0 font-bold text-[10px] w-8 h-10 flex items-center justify-center">
                                PDF
                            </div>
                            <div className="min-w-0">
                                <p className="text-[13px] font-bold text-gray-800 truncate">{file.name}</p>
                                <p className="text-[11px] text-gray-400 mt-0.5">{(file.size / 1024 / 1024).toFixed(1)} MB</p>
                            </div>
                        </div>
                        <button onClick={() => setFile(null)} className="absolute top-1/2 -translate-y-1/2 right-3 text-gray-400 hover:text-gray-600">
                            <X size={16} strokeWidth={2} />
                        </button>
                    </div>
                    <div className="flex items-center gap-1.5 mt-3 text-[#10B981] text-[12px] font-medium px-1">
                        <Check size={14} strokeWidth={3} /> Text extracted successfully
                    </div>
                </div>
            ) : (
                <div className="flex flex-col flex-1">
                    <textarea
                        value={resumeText}
                        onChange={e => setResumeText(e.target.value)}
                        placeholder="Paste resume text here..."
                        className="w-full flex-1 border border-gray-200 rounded-xl p-3 text-sm focus:ring-1 focus:ring-indigo-500 outline-none resize-none font-sans text-gray-700 bg-[#FDFDFD]"
                    />
                    <div className="flex justify-end pt-2">
                        <button type="button" onClick={() => setShowPaste(false)} className="text-[11px] font-semibold text-indigo-600">Cancel & Upload File</button>
                    </div>
                </div>
            )}

            {!file && !showPaste && (
                <div className="mt-2 text-right">
                    <button type="button" onClick={() => setShowPaste(true)} className="text-[11px] font-semibold text-gray-500 hover:text-indigo-600 underline">Or paste text instead</button>
                </div>
            )}
        </div>
    );
}
