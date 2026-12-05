export default function ProjectModalLoading() {
  return (
    <>
      <div className="fixed inset-0 bg-[#f5f5f5]/90 dark:bg-[#111]/90 z-[60]" />
      <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6">
        <div className="bg-white dark:bg-[#1a1a1a] w-full max-w-5xl h-[90vh] shadow-2xl rounded-xl border border-gray-200 dark:border-zinc-800 flex flex-col items-center justify-center gap-4">
          <div className="w-8 h-8 rounded-full border-2 border-gray-300 dark:border-zinc-700 border-t-black dark:border-t-white animate-spin" />
          <p className="text-sm text-gray-500 dark:text-gray-400">
            프로젝트 상세 정보를 불러오는 중...
          </p>
        </div>
      </div>
    </>
  );
}
