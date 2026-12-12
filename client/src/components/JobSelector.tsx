import { ChevronDown } from 'lucide-react';

interface JobSelectorProps {
    jobs: any[];
    selectedJobId: string;
    setSelectedJobId: (id: string) => void;
    onViewJob: (jobId: string) => void;
}

export default function JobSelector({ jobs, selectedJobId, setSelectedJobId, onViewJob }: JobSelectorProps) {
    const selectedJobInfo = jobs.find(j => j._id === selectedJobId);

    return (
        <div className="flex flex-col h-full border-x border-gray-100 px-8">
            <h3 className="text-[14px] font-bold text-gray-900 mb-3 tracking-tight">2. Select Job</h3>

            <div className="relative">
                <select
                    value={selectedJobId}
                    onChange={(e) => setSelectedJobId(e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-[13px] font-medium text-gray-800 focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white appearance-none cursor-pointer"
                >
                    <option value="" disabled>Select Job Target...</option>
                    {jobs.map(j => <option key={j._id} value={j._id}>{j.title}</option>)}
                </select>
                <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-500">
                    <ChevronDown size={16} strokeWidth={2} />
                </div>
            </div>

            {selectedJobInfo ? (
                <div className="mt-4 bg-[#F8F9FA] rounded-lg p-4 flex flex-col flex-1 border border-gray-50">
                    <p className="font-bold text-[13px] text-gray-900 mb-1.5">{selectedJobInfo.title}</p>
                    <p className="text-[12px] text-gray-600 leading-relaxed font-medium line-clamp-3 overflow-hidden">
                        {selectedJobInfo.description}
                    </p>
                    <div className="mt-auto pt-3">
                        <button
                            type="button"
                            onClick={() => onViewJob(selectedJobInfo._id)}
                            className="text-[#5B4EE4] text-[12px] font-semibold hover:underline"
                        >
                            View Full Description
                        </button>
                    </div>
                </div>
            ) : (
                <div className="mt-4 bg-[#F8F9FA] rounded-lg p-4 flex items-center justify-center flex-1 border border-dashed border-gray-200">
                    <p className="text-[12px] text-gray-400 font-medium">Select a job to display details.</p>
                </div>
            )}
        </div>
    );
}
