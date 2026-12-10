interface FileSessionBarProps {
  fileName: string | null;
  onReset: () => void;
}

export default function FileSessionBar({
  fileName,
  onReset,
}: FileSessionBarProps) {
  // 모바일은 첫 화면을 요약에 양보하도록 한 줄(파일명 말줄임 + 짧은 버튼),
  // sm 이상은 기존처럼 파일명을 줄바꿈해 전부 보여준다.
  return (
    <div className="flex items-center gap-3 rounded-xl border border-hairline bg-white py-2 pr-2 pl-4 sm:flex-wrap sm:justify-between sm:px-4 sm:py-3">
      <div className="min-w-0 flex-1 sm:flex-initial">
        <p
          title={fileName ?? undefined}
          className="truncate text-sm font-medium text-ink sm:whitespace-normal sm:break-words"
        >
          {fileName}
        </p>
        <p className="mt-0.5 truncate text-xs text-muted" role="status">
          분석이 완료되었습니다.
        </p>
      </div>
      <button
        type="button"
        onClick={onReset}
        aria-label="다른 파일 업로드"
        className="min-h-11 shrink-0 rounded-full border border-line bg-white px-3.5 text-xs font-medium text-ink-soft sm:px-4"
      >
        다른 파일<span className="hidden sm:inline"> 업로드</span>
      </button>
    </div>
  );
}
