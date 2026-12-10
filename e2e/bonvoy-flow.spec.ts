import { expect, test, type Page } from "@playwright/test";
import * as XLSX from "xlsx";

const COLLECTOR_URL = "https://script.google.com/macros/s/test/exec";

const HEADER_A = [
  "",
  "거래일자",
  "영업상품코드",
  "매출전표번호",
  "가맹점번호",
  "해외가맹점번호",
  "원매출금액",
  "포인트종류상세",
  "취소전표여부",
];

const HEADER_B = [
  "",
  "매입일자",
  "할부개월",
  "카드번호",
  "가맹점명",
  "해외가맹점명",
  "포인트적립대상금액",
  "포인트적립금액",
  "집계작업일자",
];

type Transaction = [
  number,
  string,
  string,
  number,
  string,
  number,
  "Y" | "N",
];

const TRANSACTIONS: Transaction[] = [
  [1, "VISA해외사용일시불", "COURTYARD BY MARRIOTT", 234068, "L2", 702, "N"],
  // Keep a low-confidence hotel-like name for the needs_review include flow.
  [2, "VISA해외사용일시불", "ISTANBUL BOUTIQUE HOTEL", 209755, "L2", 629, "N"],
  [3, "VISA해외사용일시불", "SAMMAEBONG CO LTD", 600000, "L2", 1800, "N"],
  [4, "VISA해외사용일시불", "JW MARRIOTT SEOUL", 500000, "L5", 2500, "N"],
  [5, "VISA해외사용일시불", "SHERATON GRAND", 410000, "L2", 1230, "Y"],
];

function workbookPayload(
  name = "sample.xlsx",
  matrix: unknown[][] = statementMatrix()
) {
  const sheet = XLSX.utils.aoa_to_sheet(matrix);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "Sheet1");
  const data = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
  return {
    name,
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: Buffer.from(data),
  };
}

function statementMatrix(transactions = TRANSACTIONS): unknown[][] {
  const rows: unknown[][] = [HEADER_A, HEADER_B];
  for (const [sequence, domestic, overseas, amount, grade, points, canceled] of
    transactions) {
    rows.push([
      String(sequence),
      46123 + sequence,
      "52001",
      `slip-${sequence}`,
      "merchant-id",
      "overseas-id",
      amount,
      grade,
      canceled,
    ]);
    rows.push([
      "",
      46125 + sequence,
      "0",
      "1234-5678-9012-3456",
      domestic,
      overseas,
      amount,
      points,
      46170,
    ]);
  }
  return rows;
}

async function upload(page: Page, payload = workbookPayload()) {
  await page.locator('input[type="file"]').setInputFiles(payload);
  await expect(page.getByText("분석이 완료되었습니다.")).toBeVisible();
}

async function expectSummaryCard(page: Page, label: string, value: string) {
  const summary = page.getByRole("region", { name: "분석 요약" });
  const card = summary.getByText(label, { exact: true }).locator("..");
  await expect(card.getByText(value, { exact: true })).toBeVisible();
}

test("treats unmapped L4/L5 as normal and submits aliases only after consent", async ({
  page,
}) => {
  const collectorBodies: Record<string, unknown>[] = [];
  const mutationRequests: string[] = [];
  page.on("request", (request) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method())) {
      mutationRequests.push(request.url());
    }
  });
  await page.route(`${COLLECTOR_URL}**`, async (route) => {
    collectorBodies.push(JSON.parse(route.request().postData() ?? "{}"));
    await route.fulfill({ status: 204, body: "" });
  });

  const transactions: Transaction[] = [
    [1, "유한회사 오로라비즈니스", "", 180000, "L4", 900, "N"],
    [
      2,
      "VISA해외사용일시불",
      "QINGDAOQINGMAO TEST CO LTD",
      220000,
      "L5",
      1100,
      "N",
    ],
  ];

  await page.goto("/");
  await upload(
    page,
    workbookPayload(
      "grade-confirmed.xlsx",
      statementMatrix(transactions)
    )
  );

  await expectSummaryCard(page, "전체 거래", "2건");
  await expectSummaryCard(page, "Marriott 추정", "2건");
  await expectSummaryCard(page, "정상 적립", "2건");
  await expectSummaryCard(page, "적립 누락 의심", "0건");
  await expectSummaryCard(page, "확인 필요", "0건");
  await expectSummaryCard(page, "예상 추가 포인트", "0P");
  await expect(
    page.getByText("추가로 확인할 미분류 거래가 없습니다.")
  ).toBeVisible();
  await expect(
    page.getByText(
      "서비스 개선 제보 목록 2건 · 마지막 단계에서 직접 보내기 전까지 전송되지 않아요"
    )
  ).toBeVisible();
  expect(collectorBodies).toHaveLength(0);
  expect(mutationRequests).toHaveLength(0);

  await page
    .getByRole("button", { name: "정상 적립 2건 펼치기" })
    .click();
  await expect(
    page.getByText(
      "명세서 L4 등급으로 메리어트 특별적립 확인 · 가맹점명은 DB 미등록"
    )
  ).toBeVisible();
  await expect(
    page.getByText(
      "명세서 L5 등급으로 메리어트 특별적립 확인 · 가맹점명은 DB 미등록"
    )
  ).toBeVisible();

  const domesticAliasButton = page.getByRole("button", {
    name: "유한회사 오로라비즈니스 가맹점명을 서비스 개선 제보 목록에서 제외",
  });
  const overseasAliasButton = page.getByRole("button", {
    name: "QINGDAOQINGMAO TEST CO LTD 가맹점명을 서비스 개선 제보 목록에서 제외",
  });
  await expect(domesticAliasButton).toHaveAttribute("aria-pressed", "true");
  await expect(overseasAliasButton).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByText(
      "서비스 개선 제보 목록에 자동 포함됨"
    )
  ).toHaveCount(2);

  await overseasAliasButton.click();
  await expect(
    page.getByRole("button", {
      name: "QINGDAOQINGMAO TEST CO LTD 가맹점명을 서비스 개선 제보 목록에 다시 포함",
    })
  ).toHaveAttribute("aria-pressed", "false");
  await expect(
    page.getByText(
      "서비스 개선 제보 목록 1건 · 마지막 단계에서 직접 보내기 전까지 전송되지 않아요"
    )
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: "QINGDAOQINGMAO TEST CO LTD 가맹점명을 서비스 개선 제보 목록에 다시 포함",
    })
    .click();
  expect(collectorBodies).toHaveLength(0);
  expect(mutationRequests).toHaveLength(0);

  await page
    .getByRole("button", { name: "문의 보내기 단계로 이동" })
    .click();
  await expect(
    page.getByRole("heading", { name: "문의에 담을 항목이 없어요" })
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "판단 제보" })
  ).toContainText(
    "DB 미등록 특별적립(L4·L5·C2·C3) 가맹점명 2건은 제보 목록에 자동으로 포함됐습니다."
  );
  await page
    .getByRole("button", { name: "서비스 개선 정보 보내기 (2건)" })
    .click();

  await expect.poll(() => collectorBodies.length).toBe(2);
  expect(mutationRequests).toEqual([COLLECTOR_URL, COLLECTOR_URL]);
  expect(collectorBodies).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        merchant_raw_name: "유한회사 오로라비즈니스",
        normalized_merchant_name: null,
        user_action: "include",
        detected_status: "ok_l5",
        detected_confidence: "none",
        point_type: "L4",
      }),
      expect.objectContaining({
        merchant_raw_name: "QINGDAOQINGMAO TEST CO LTD",
        normalized_merchant_name: null,
        user_action: "include",
        detected_status: "ok_l5",
        detected_confidence: "none",
        point_type: "L5",
      }),
    ])
  );
  const serialized = JSON.stringify(collectorBodies);
  expect(serialized).not.toContain("180000");
  expect(serialized).not.toContain("grade-confirmed.xlsx");
});

test("uploads locally and keeps feedback local until explicit submission", async ({
  page,
}) => {
  const collectorBodies: Record<string, unknown>[] = [];
  const mutationRequests: string[] = [];
  page.on("request", (request) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method())) {
      mutationRequests.push(request.url());
    }
  });
  await page.route(`${COLLECTOR_URL}**`, async (route) => {
    collectorBodies.push(JSON.parse(route.request().postData() ?? "{}"));
    await route.fulfill({ status: 204, body: "" });
  });

  await page.goto("/");
  await upload(page);

  await expectSummaryCard(page, "전체 거래", "5건");
  await expectSummaryCard(page, "Marriott 추정", "3건");
  await expectSummaryCard(page, "정상 적립", "1건");
  await expectSummaryCard(page, "적립 누락 의심", "1건");
  await expectSummaryCard(page, "확인 필요", "1건");
  await expectSummaryCard(page, "예상 추가 포인트", "468P");
  await expect(
    page.getByRole("button", { name: "결과 확인·판정 단계로 이동" })
  ).toHaveAttribute("aria-current", "step");
  await expect(
    page.getByRole("region", { name: "신한카드 문의 문구" })
  ).toHaveCount(0);
  expect(collectorBodies).toHaveLength(0);
  expect(mutationRequests).toHaveLength(0);

  await page
    .getByRole("button", {
      name: "COURTYARD BY MARRIOTT 거래를 문의에서 제외",
    })
    .click();
  await expectSummaryCard(page, "예상 추가 포인트", "0P");
  // Full judgment-submission card lives on step 3; step 2 only shows a thin reminder.
  await expect(page.getByRole("region", { name: "판단 제보" })).toHaveCount(0);
  await expect(
    page.getByText(
      "서비스 개선 제보 목록 1건 · 마지막 단계에서 직접 보내기 전까지 전송되지 않아요"
    )
  ).toBeVisible();

  await page.getByRole("button", { name: "문의 보내기 단계로 이동" }).click();
  await expect(
    page.getByRole("heading", { name: "문의에 담을 항목이 없어요" })
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "문구 복사" })).toBeDisabled();
  await expect(
    page.getByRole("region", { name: "문의 보내기 채널" })
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "서비스 개선 정보 보내기 (1건)" })
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "판단 제보" })
  ).not.toContainText("DB 미등록 특별적립(L4·L5·C2·C3) 가맹점명");
  expect(collectorBodies).toHaveLength(0);
  await page.getByRole("button", { name: "이전" }).click();

  await page
    .getByRole("button", {
      name: "COURTYARD BY MARRIOTT 거래를 문의에 다시 포함",
    })
    .click();
  await expectSummaryCard(page, "예상 추가 포인트", "468P");
  await expect(
    page.getByRole("button", {
      name: "COURTYARD BY MARRIOTT 거래를 문의에서 제외",
    })
  ).toBeVisible();

  const reviewGroup = page.getByRole("group", {
    name: "ISTANBUL BOUTIQUE HOTEL 거래 문의 반영",
  });
  await reviewGroup.getByRole("button", { name: "문의에 포함" }).click();
  await expectSummaryCard(page, "예상 추가 포인트", "888P");
  expect(collectorBodies).toHaveLength(0);
  expect(mutationRequests).toHaveLength(0);

  const allTransactionsToggle = page.getByRole("button", {
    name: "미분류 거래 1건 펼치기",
  });
  await expect(allTransactionsToggle).toHaveAttribute("aria-expanded", "false");
  await allTransactionsToggle.click();
  await expect(
    page.locator('[aria-controls="all-transactions-content"]')
  ).toHaveAttribute("aria-expanded", "true");

  await page
    .getByRole("button", {
      name: "SAMMAEBONG CO LTD 거래를 메리어트로 표시",
    })
    .click();
  await expectSummaryCard(page, "예상 추가 포인트", "2,088P");
  expect(collectorBodies).toHaveLength(0);

  await page
    .getByRole("button", {
      name: "SAMMAEBONG CO LTD 거래의 메리어트 표시 해제",
    })
    .click();
  await expectSummaryCard(page, "예상 추가 포인트", "888P");

  await page.getByRole("button", { name: "문의 문구 만들기" }).click();
  await expect(
    page.getByRole("button", { name: "문의 보내기 단계로 이동" })
  ).toHaveAttribute("aria-current", "step");
  await expect(
    page.getByRole("region", { name: "신한카드 문의 문구" })
  ).toContainText("COURTYARD BY MARRIOTT");
  await expect(
    page.getByRole("region", { name: "신한카드 문의 문구" })
  ).toContainText("ISTANBUL BOUTIQUE HOTEL");

  const sendRegion = page.getByRole("region", { name: "문의 보내기 채널" });
  await expect(sendRegion.getByRole("link", { name: /1:1 문의/ })).toBeVisible();
  await expect(
    sendRegion.getByRole("link", { name: /1544-7000/ })
  ).toBeVisible();
  await expect(
    sendRegion.getByRole("button", { name: "다른 앱으로 공유" })
  ).toBeVisible();

  await expect(page.getByText(/임시 익명 ID만/)).toBeVisible();
  await page
    .getByRole("button", { name: "서비스 개선 정보 보내기 (1건)" })
    .click();
  await expect.poll(() => collectorBodies.length).toBe(1);
  expect(mutationRequests).toEqual([COLLECTOR_URL]);
  expect(collectorBodies[0]).toMatchObject({
    merchant_raw_name: "ISTANBUL BOUTIQUE HOTEL",
    user_action: "include",
  });
  for (const body of collectorBodies) {
    expect(Object.keys(body).sort()).toEqual(
      [
        "anonymous_session_id",
        "detected_confidence",
        "detected_status",
        "merchant_raw_name",
        "normalized_merchant_name",
        "point_type",
        "type",
        "user_action",
      ].sort()
    );
    const serialized = JSON.stringify(body);
    expect(serialized).not.toContain("234068");
    expect(serialized).not.toContain("209755");
    expect(serialized).not.toContain("3456");
    expect(serialized).not.toContain("sample.xlsx");
  }
  await expect(
    page.getByRole("button", { name: "도와주셔서 감사합니다" })
  ).toBeDisabled();

  await page.getByRole("button", { name: "이전" }).click();
  await expectSummaryCard(page, "예상 추가 포인트", "888P");

  await page.getByRole("button", { name: "다른 파일 업로드" }).click();
  await expect(page.getByText("엑셀 파일은 어디서 받나요?")).toBeVisible();
  await upload(page, workbookPayload("sample.xlsx"));
  await expectSummaryCard(page, "전체 거래", "5건");
});

test("renders responsive cards without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByText("파일은 브라우저 안에서만 분석되고 서버로 전송되지 않아요")
  ).toBeVisible();
  await upload(page);

  // Narrow footer: the status gets its own single line above the buttons.
  const footerStatus = page.getByText(/^문의 반영 \d+건/);
  const statusBox = await footerStatus.boundingBox();
  const nextBox = await page
    .getByRole("button", { name: "문의 문구 만들기" })
    .boundingBox();
  expect(statusBox && nextBox).toBeTruthy();
  expect(statusBox!.height).toBeLessThanOrEqual(24);
  expect(statusBox!.y + statusBox!.height).toBeLessThanOrEqual(nextBox!.y);

  await expect(page.locator("table:visible")).toHaveCount(0);
  await expect(
    page
      .getByRole("region", { name: "적립 누락 의심 거래" })
      .locator("article:visible")
  ).toHaveCount(1);
  await expect(
    page
      .getByRole("region", { name: "확인 필요 거래" })
      .locator("article:visible")
  ).toHaveCount(1);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth
    )
  ).toBe(true);

  const toggle = page.getByRole("button", { name: "미분류 거래 1건 펼치기" });
  await expect(toggle).toHaveAttribute("aria-controls", "all-transactions-content");
  await toggle.click();
  await expect(
    page
      .getByRole("region", { name: "전체 거래" })
      .locator("article:visible")
  ).toHaveCount(1);
  await expect(
    page
      .getByRole("region", { name: "전체 거래" })
      .getByText("COURTYARD BY MARRIOTT", { exact: true })
  ).toHaveCount(0);
  await expect(
    page
      .getByRole("region", { name: "전체 거래" })
      .getByText("JW MARRIOTT SEOUL", { exact: true })
  ).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth
    )
  ).toBe(true);
});

test.describe("touch devices", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 812 } });

  test("leads the drop zone with tap-to-choose on coarse pointers", async ({ page }) => {
    await page.goto("/");
    const dropZone = page.getByRole("button", { name: "엑셀 파일 업로드" });
    await expect(dropZone.getByText("눌러서 엑셀 파일 선택하기")).toBeVisible();
    await expect(dropZone.getByText("여기에 파일을 끌어다 놓으세요")).toBeHidden();
  });
});

test("resets parse-report state for each new diagnostic", async ({ page }) => {
  const reports: Record<string, unknown>[] = [];
  await page.route(`${COLLECTOR_URL}**`, async (route) => {
    reports.push(JSON.parse(route.request().postData() ?? "{}"));
    await route.fulfill({ status: 204, body: "" });
  });
  await page.goto("/");

  await page.locator('input[type="file"]').setInputFiles(
    workbookPayload("wrong-one.xlsx", [
      ["항목", "값"],
      ["a", "b"],
    ])
  );
  await expect(page.getByText("파일을 분석하지 못했습니다.")).toBeVisible();
  await page.getByRole("button", { name: "원클릭 제보 보내기" }).click();
  await expect(page.getByRole("button", { name: /제보 완료/ })).toBeVisible();
  await expect.poll(() => reports.length).toBe(1);

  await page.locator('input[type="file"]').setInputFiles({
    name: "wrong.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("not excel"),
  });
  await expect(page.getByText(/xlsx 또는 xls 형식/)).toBeVisible();
  await expect(page.getByRole("button", { name: /원클릭 제보/ })).toHaveCount(0);

  await page.locator('input[type="file"]').setInputFiles(
    workbookPayload("wrong-two.xlsx", [
      ["포인트종류 9", "금액 8"],
      ["c", "d"],
    ])
  );
  await expect(
    page.getByRole("button", { name: "원클릭 제보 보내기" })
  ).toBeVisible();
  await page.getByRole("button", { name: "원클릭 제보 보내기" }).click();
  await expect.poll(() => reports.length).toBe(2);
  expect(reports[0].diagnostic).not.toBe(reports[1].diagnostic);
});

test("recognizes the approved three hotels but keeps short and old names review-only without uploading data", async ({ page }) => {
  const mutationRequests: string[] = [];
  const pageErrors: string[] = [];
  page.on("request", (request) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method())) mutationRequests.push(request.url());
  });
  page.on("pageerror", (error) => pageErrors.push(error.message));
  // An accidental collector request must never reach any real collector.
  await page.route("https://script.google.com/**", async (route) => {
    await route.fulfill({ status: 204, body: "" });
  });

  const transactions: Transaction[] = [
    [1, "VISA해외사용일시불", "ARTEZIA BENGALURU", 100000, "L2", 300, "N"],
    [2, "VISA해외사용일시불", "THE FERN RESIDENCY SOMNATH SERIES BY MARRIOTT", 100000, "L2", 300, "N"],
    [3, "VISA해외사용일시불", "MASON PATTAYA", 100000, "L2", 300, "N"],
    [4, "VISA해외사용일시불", "ARTEZIA", 100000, "L2", 300, "N"],
    [5, "VISA해외사용일시불", "MASON", 100000, "L2", 300, "N"],
    [6, "VISA해외사용일시불", "THE FERN RESIDENCY SOMNATH", 100000, "L2", 300, "N"],
  ];
  const matrix = statementMatrix(transactions);
  const serial = (Date.UTC(2026, 9, 11) - Date.UTC(1899, 11, 30)) / 86400000;
  for (const row of matrix.slice(2)) row[1] = serial;

  await page.goto("/");
  await upload(page, workbookPayload("approved-three-synthetic.xlsx", matrix));
  await expectSummaryCard(page, "전체 거래", "6건");
  await expectSummaryCard(page, "Marriott 추정", "3건");
  await expectSummaryCard(page, "정상 적립", "0건");
  await expectSummaryCard(page, "적립 누락 의심", "3건");
  await expectSummaryCard(page, "확인 필요", "3건");
  await expectSummaryCard(page, "예상 추가 포인트", "600P");
  expect(mutationRequests).toHaveLength(0);
  expect(pageErrors).toHaveLength(0);
});

test("keeps SHAFO review-only until explicit local inclusion, without changing its neighbor or sending data", async ({ page }) => {
  const shafo = "Fairfield by Marriott Shanghai Hongqiao NECC";
  const neighbor = "Fairfield by Marriott Shanghai Hongqiao";
  const mutationRequests: string[] = [];
  const pageErrors: string[] = [];
  page.on("request", (request) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method())) mutationRequests.push(request.url());
  });
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.route("https://script.google.com/**", async (route) => {
    await route.fulfill({ status: 204, body: "" });
  });

  const transactions: Transaction[] = [
    [1, "VISA해외사용일시불", shafo, 100000, "L2", 300, "N"],
    [2, "VISA해외사용일시불", neighbor, 100000, "L2", 300, "N"],
    [3, "VISA해외사용일시불", shafo, 100000, "L5", 500, "N"],
    [4, "VISA해외사용일시불", shafo, 100000, "L2", 300, "Y"],
  ];
  const matrix = statementMatrix(transactions);
  const serial = (Date.UTC(2026, 9, 11) - Date.UTC(1899, 11, 30)) / 86400000;
  for (const row of matrix.slice(2)) row[1] = serial;

  await page.goto("/");
  await upload(page, workbookPayload("shafo-review-synthetic.xlsx", matrix));
  await expectSummaryCard(page, "전체 거래", "4건");
  await expectSummaryCard(page, "Marriott 추정", "2건");
  await expectSummaryCard(page, "정상 적립", "1건");
  await expectSummaryCard(page, "적립 누락 의심", "1건");
  await expectSummaryCard(page, "확인 필요", "1건");
  await expectSummaryCard(page, "예상 추가 포인트", "200P");

  const reviewRegion = page.getByRole("region", { name: "확인 필요 거래" });
  await expect(reviewRegion).toContainText(shafo);
  await expect(reviewRegion).toContainText("검색 캐시에 휴업 안내");
  const missingRegion = page.getByRole("region", { name: "적립 누락 의심 거래" });
  await expect(missingRegion).toContainText(neighbor);
  await expect(missingRegion).not.toContainText(shafo);
  const feedback = reviewRegion.getByRole("group", { name: `${shafo} 거래 문의 반영` });
  await feedback.getByRole("button", { name: "문의에 포함" }).click();
  await expectSummaryCard(page, "예상 추가 포인트", "400P");

  await page.getByRole("button", { name: "문의 보내기 단계로 이동" }).click();
  const inquiry = page.getByRole("region", { name: "신한카드 문의 문구" });
  await expect(inquiry).toContainText(shafo);
  await expect(inquiry).toContainText(neighbor);
  await page.getByRole("button", { name: "이전", exact: true }).click();
  await feedback.getByRole("button", { name: "문의에서 제외" }).click();
  await expectSummaryCard(page, "예상 추가 포인트", "200P");
  await page.getByRole("button", { name: "문의 보내기 단계로 이동" }).click();
  await expect(inquiry).not.toContainText(shafo);
  await expect(inquiry).toContainText(neighbor);
  expect(mutationRequests).toHaveLength(0);
  expect(pageErrors).toHaveLength(0);
});

test("analyzes a mixed The Best and The Classic export row by row without sending data", async ({ page }) => {
  const mutationRequests: string[] = [];
  page.on("request", (request) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method())) {
      mutationRequests.push(request.url());
    }
  });

  // Synthetic rows. The C4 top-up shares sequence 2, so it carries the same
  // slip number and date as its C1 payment.
  const transactions: Transaction[] = [
    [1, "VISA해외사용일시불", "COURTYARD BY MARRIOTT", 234068, "L2", 702, "N"],
    [2, "VISA해외사용일시불", "QINHUANGDAO MARRIOTT RESO", 100000, "C1", 100, "N"],
    [2, "VISA해외사용일시불", "QINHUANGDAO MARRIOTT RESO", 100000, "C4", 50, "N"],
    [3, "VISA해외사용일시불", "MIYAKO HOTELSSHERATON OSK", 300000, "C3", 1200, "N"],
    [4, "판교테크노밸리호텔", "", 200000, "C2", 800, "N"],
    // An everyday purchase with its top-up, and a top-up without a payment.
    [5, "스타벅스 강남점", "", 6500, "C1", 7, "N"],
    [5, "스타벅스 강남점", "", 6500, "C4", 3, "N"],
    [6, "GS25 역삼점", "", 10000, "C4", 5, "N"],
    // A grade code no supported card defines.
    [7, "VISA해외사용일시불", "HOTEL 55 CHICAGO", 100000, "C5", 100, "N"],
  ];

  await page.goto("/");
  await upload(page, workbookPayload("mixed-cards.xlsx", statementMatrix(transactions)));

  await expectSummaryCard(page, "전체 거래", "9건");
  await expectSummaryCard(page, "Marriott 추정", "5건");
  await expectSummaryCard(page, "정상 적립", "2건");
  await expectSummaryCard(page, "적립 누락 의심", "2건");
  await expectSummaryCard(page, "확인 필요", "1건");
  await expectSummaryCard(page, "예상 추가 포인트", "718P");
  await expect(page.getByRole("region", { name: "분석 요약" })).toContainText(
    "명세서 등급으로 카드를 구분했어요 · 더 클래식 거래 7건은 C2·C3(1,000원당 4P) 기준, 더 베스트 거래 1건은 L4·L5(1,000원당 5P) 기준으로 확인했어요."
  );
  await expect(page.getByText("실제 C1+C4 → 예상 C3")).toBeVisible();

  // An unsupported grade is reported as "unsure" by default and never estimated.
  const unsupported = page.getByRole("group", { name: "HOTEL 55 CHICAGO 거래 문의 반영" });
  await expect(page.getByText("지원하지 않는 적립 등급이에요")).toBeVisible();
  await expect(unsupported.getByRole("button", { name: "모르겠음" })).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByText("‘모르겠음’으로 표시돼 서비스 개선 제보 목록에 포함됐어요")
  ).toBeVisible();

  // Paired top-up lines stay on their payment row; only an orphan is listed.
  await page
    .getByRole("button", { name: "미분류 거래 1건 · 짝 없는 추가적립 1건 펼치기" })
    .click();
  const unmatched = page.locator("#all-transactions-content");
  await expect(unmatched.locator("article")).toHaveCount(2);
  await expect(unmatched).toContainText("스타벅스 강남점");
  await expect(unmatched).toContainText("C1+C4 10P");
  await expect(unmatched).toContainText(
    "C4 추가적립 행 · 짝이 되는 기본 적립 결제를 찾지 못해 합계에 넣지 않았습니다."
  );
  await expect(unmatched).not.toContainText("QINHUANGDAO MARRIOTT RESO");
  await expect(
    page.getByRole("button", { name: "스타벅스 강남점 거래를 메리어트로 표시" })
  ).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "GS25 역삼점 거래를 메리어트로 표시" })
  ).toHaveCount(0);

  await page.getByRole("button", { name: "문의 보내기 단계로 이동" }).click();
  await expect(page.getByRole("region", { name: "판단 제보" })).toContainText(
    "지원하지 않는 적립 등급 1건은 제보 목록에 자동으로 포함됐습니다."
  );
  await page.getByRole("button", { name: "이전" }).click();
  await unsupported.getByRole("button", { name: "문의에 포함" }).click();
  await expectSummaryCard(page, "예상 추가 포인트", "718P");

  await page.getByRole("button", { name: "문의 보내기 단계로 이동" }).click();
  const inquiry = page.getByRole("region", { name: "신한카드 문의 문구" });
  await expect(inquiry).toContainText(
    "정상 특별적립 등급(더 베스트: 해외 L5·국내 L4 / 더 클래식: 해외 C3·국내 C2)"
  );
  await expect(inquiry).toContainText("[적립 등급 확인 요청]");
  await expect(inquiry).toContainText(
    "HOTEL 55 CHICAGO / 100,000원 / 실제 C5 → 특별적립 대상 여부 확인 요청"
  );
  await expect(inquiry).toContainText(
    "(적립 등급을 확인하지 못한 1건은 포인트 차이에서 제외했습니다.)"
  );
  await expect(inquiry).toContainText("[메리어트 본보이™ 더 베스트 신한카드]");
  await expect(inquiry).toContainText("[메리어트 본보이™ 더 클래식 신한카드]");
  await expect(inquiry).toContainText(
    "QINHUANGDAO MARRIOTT RESO / 100,000원 / 실제 C1+C4(150P) → C3 예상 / 차이 250P"
  );
  await expect(inquiry).toContainText("총 718포인트가 덜 적립된 것으로 보입니다");
  expect(mutationRequests).toHaveLength(0);
});
