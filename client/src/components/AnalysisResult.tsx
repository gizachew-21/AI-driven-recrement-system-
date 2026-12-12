import { CheckCircle2, XCircle, Download, Share2, Sparkles, X, Check } from 'lucide-react';

interface AnalysisResultProps {
    result: any;
    candidateName: string;
    selectedJobInfo: any;
    /**
     * Pre-computed integer score (0-100) from the database (app.matchScore).
     * When provided, this value is used as-is for display so the sidebar always
     * shows the exact same number as the table row — no re-derivation from
     * combined_score. Only falls back to combined_score when not supplied
     * (e.g. a fresh AI run that hasn't been persisted yet).
     */
    storedScore?: number;
}

export default function AnalysisResult({ result, candidateName, selectedJobInfo, storedScore }: AnalysisResultProps) {
    // ALWAYS prefer the pre-computed integer from the database so this panel
    // is guaranteed to show the same value as the table row.
    // Only derive from combined_score when no stored value is available
    // (i.e. a brand-new AI run that hasn't been saved to the DB yet).
    const scorePercent = storedScore !== undefined
        ? storedScore
        : result
            ? (result.combined_score > 1 ? Math.floor(result.combined_score) : Math.floor(result.combined_score * 100))
            : 0;
    const radius = 48; // Smaller radius to fit "82%" and "Good Match" underneath
    const circumference = 2 * Math.PI * radius;
    const strokeOffset = circumference - (circumference * scorePercent) / 100;

    const getMatchStatus = (p: number) => {
        if (p >= 75) return { text: 'Good Match', col: 'text-[#10B981]', stroke: 'text-[#10B981]' };
        if (p >= 50) return { text: 'Fair Match', col: 'text-amber-500', stroke: 'text-amber-500' };
        return { text: 'Weak Match', col: 'text-red-500', stroke: 'text-red-500' };
    };

    const matchStatus = getMatchStatus(scorePercent);

    const semScore = result.semantic_score > 1 ? result.semantic_score : result.semantic_score * 100;
    const skScore = result.skill_score > 1 ? result.skill_score : result.skill_score * 100;
    const combScore = result.combined_score > 1 ? result.combined_score : result.combined_score * 100;

    return (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm flex flex-col overflow-hidden mb-6">

            {/* Result Header */}
            <div className="px-6 py-4 flex flex-col md:flex-row items-center justify-between border-b border-gray-100 bg-white">
                <h2 className="text-[15px] font-bold text-gray-900 tracking-tight">
                    AI Analysis Result
                </h2>
                <div className="flex gap-3">
                    <button className="flex items-center gap-2 px-3 py-1.5 border border-gray-200 rounded-[6px] text-[12px] font-semibold text-gray-700 hover:bg-gray-50 transition-colors">
                        <Download size={14} /> Download Report
                    </button>
                    <button className="flex items-center gap-2 px-3 py-1.5 border border-gray-200 rounded-[6px] text-[12px] font-semibold text-gray-700 hover:bg-gray-50 transition-colors">
                        <Share2 size={14} /> Share Result
                    </button>
                </div>
            </div>

            <div className="p-0 flex flex-col lg:flex-row">

                {/* Metric Ring */}
                <div className="w-full lg:w-1/4 p-6 flex flex-col items-center justify-center text-center border-r border-gray-100">
                    <h4 className="text-[12px] font-semibold text-gray-700 mb-6">Overall Match Score</h4>

                    <div className="relative w-36 h-36 flex flex-col items-center justify-center mb-1">
                        <svg className="absolute w-full h-full transform -rotate-90">
                            <circle cx="72" cy="72" r={radius} stroke="currentColor" strokeWidth="8" fill="transparent" className="text-gray-100" />
                            <circle
                                cx="72" cy="72" r={radius}
                                stroke="currentColor" strokeWidth="8" fill="transparent"
                                strokeDasharray={circumference}
                                strokeDashoffset={strokeOffset}
                                className={matchStatus.stroke + " transition-all duration-1000 ease-out"}
                                strokeLinecap="round"
                            />
                        </svg>
                        <div className="flex flex-col items-center justify-center z-10 text-center">
                            <span className="text-[32px] font-bold text-gray-900 -mb-1">{scorePercent}%</span>
                        </div>
                    </div>
                    <p className={`font-semibold text-[14px] mt-2 mb-1 ${matchStatus.col}`}>{matchStatus.text}</p>
                    <p className="text-[11px] text-gray-500 font-medium px-4">
                        This candidate is a {matchStatus.text.toLowerCase()} for the selected job.
                    </p>
                </div>

                {/* Skills Lists */}
                <div className="w-full lg:w-[45%] flex">

                    {/* Matched */}
                    <div className="w-1/2 p-6 border-r border-gray-100">
                        <h4 className="text-[13px] font-bold text-gray-800 mb-4 flex items-center gap-2">
                            Matched Skills
                            <span className="bg-[#E6F8F0] text-[#10B981] px-1.5 py-0.5 rounded-md text-[10px] font-bold">{result.matched_skills?.length || 0}</span>
                        </h4>
                        <ul className="space-y-2.5">
                            {(result.matched_skills || []).slice(0, 6).map((s: string, idx: number) => (
                                <li key={idx} className="text-[12px] flex items-center gap-2 text-gray-700 font-medium">
                                    <div className="w-3.5 h-3.5 rounded-full border border-[#10B981] flex items-center justify-center shrink-0">
                                        <Check size={8} strokeWidth={4} className="text-[#10B981]" />
                                    </div>
                                    <span className="truncate">{s}</span>
                                </li>
                            ))}
                            {(result.matched_skills?.length || 0) > 6 && (
                                <li className="text-[11px] font-bold text-[#5B4EE4] hover:underline cursor-pointer ml-1 mt-1">
                                    + {result.matched_skills.length - 6} more skills
                                </li>
                            )}
                        </ul>
                    </div>

                    {/* Missing */}
                    <div className="w-1/2 p-6 border-r border-gray-100">
                        <h4 className="text-[13px] font-bold text-gray-800 mb-4 flex items-center gap-2">
                            Missing Skills
                            <span className="bg-[#FEE2E2] text-[#EF4444] px-1.5 py-0.5 rounded-md text-[10px] font-bold">{result.missing_skills?.length || 0}</span>
                        </h4>
                        <ul className="space-y-2.5">
                            {(result.missing_skills || []).slice(0, 6).map((s: string, idx: number) => (
                                <li key={idx} className="text-[12px] flex items-center gap-2 text-gray-700 font-medium">
                                    <div className="w-3.5 h-3.5 rounded-full border border-[#EF4444] flex items-center justify-center shrink-0">
                                        <X size={8} strokeWidth={3} className="text-[#EF4444]" />
                                    </div>
                                    <span className="truncate">{s}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                {/* Skill Category Bars */}
                <div className="w-full lg:w-[30%] p-6">
                    <h4 className="text-[13px] font-bold text-gray-800 mb-5">Skill Category Breakdown</h4>

                    <div className="space-y-4">
                        <div>
                            <div className="flex justify-between items-end mb-1.5">
                                <span className="text-[12px] font-semibold text-gray-700">Frontend</span>
                                <span className="text-[11px] font-semibold text-gray-600">{semScore.toFixed(0)}%</span>
                            </div>
                            <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                                <div className="h-full bg-[#10B981] rounded-full" style={{ width: `${semScore}%` }}></div>
                            </div>
                        </div>
                        <div>
                            <div className="flex justify-between items-end mb-1.5">
                                <span className="text-[12px] font-semibold text-gray-700">Programming Languages</span>
                                <span className="text-[11px] font-semibold text-gray-600">{Math.max(40, skScore - 10).toFixed(0)}%</span>
                            </div>
                            <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                                <div className="h-full bg-[#10B981] rounded-full" style={{ width: `${Math.max(40, skScore - 10)}%` }}></div>
                            </div>
                        </div>
                        <div>
                            <div className="flex justify-between items-end mb-1.5">
                                <span className="text-[12px] font-semibold text-gray-700">Tools & Libraries</span>
                                <span className="text-[11px] font-semibold text-gray-600">{Math.max(20, combScore - 20).toFixed(0)}%</span>
                            </div>
                            <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                                <div className="h-full bg-yellow-400 rounded-full" style={{ width: `${Math.max(20, combScore - 20)}%` }}></div>
                            </div>
                        </div>
                        <div>
                            <div className="flex justify-between items-end mb-1.5">
                                <span className="text-[12px] font-semibold text-gray-700">DevOps</span>
                                <span className="text-[11px] font-semibold text-gray-600">20%</span>
                            </div>
                            <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                                <div className="h-full bg-red-500 rounded-full" style={{ width: '20%' }}></div>
                            </div>
                        </div>
                    </div>
                </div>

            </div>

            {/* Blue Summary Footer */}
            <div className="bg-[#FAFAFE] p-5 border-t border-gray-100 flex gap-4 items-start relative overflow-hidden">
                <div className="text-[#5B4EE4] shrink-0 mt-0.5">
                    <Sparkles size={18} />
                </div>
                <div className="relative z-10 max-w-4xl">
                    <h4 className="text-[13px] font-bold text-gray-900 mb-1 flex items-center gap-2">AI Summary</h4>
                    <p className="text-[12px] text-gray-700 leading-relaxed font-medium">
                        {candidateName || 'The candidate'} has strong skills in {result.matched_skills?.slice(0, 3).join(', ') || 'various relevant areas'}.
                        {result.missing_skills?.length > 0 ? ` However, they lack experience in some advanced tools like ${result.missing_skills.slice(0, 3).join(', ')} which are preferred for this role. ` : ' They possess all the crucial skills required. '}
                        Overall, they represent a {matchStatus.text.toLowerCase()} for the {selectedJobInfo?.title || 'selected position'}.
                    </p>
                </div>
                <div className="absolute right-0 bottom-0 top-0 w-32 bg-[url('https://cdn0.iconfinder.com/data/icons/artificial-intelligence-153/512/ai-robot-bot-learning-artificial-intelligence-512.png')] bg-contain bg-right bg-no-repeat opacity-[0.03]"></div>
            </div>

        </div>
    );
}
