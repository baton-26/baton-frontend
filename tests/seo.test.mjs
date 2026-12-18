import assert from "node:assert/strict";
import test from "node:test";

const origin = "https://www.baton26.kr";
const pages = [
  ["/", "바톤 | 학원과 강사를 잇는 비공개 매칭", origin],
  ["/guide?role=owner", "학원 원장 이용 안내 | 바톤", origin + "/guide?role=owner"],
  ["/guide?role=instructor", "강사 이용 안내 | 바톤", origin + "/guide?role=instructor"],
];

/** 운영 주소로 요청을 보내거나 리다이렉트를 따라가지 않고 로컬 빌드만 읽는다. */
async function request(path, headers = {}, status = 200) {
  const response = await fetch("http://127.0.0.1:13669" + path, {
    headers: { "User-Agent": "Yeti/1.1", ...headers },
    redirect: "manual",
    signal: AbortSignal.timeout(5000),
  });
  assert.equal(response.status, status, path);
  const body = await response.text();
  const head = body.match(/<head>([\s\S]*?)<\/head>/)?.[1] ?? "";
  return { body, head, headers: response.headers };
}

for (const agent of ["Yeti/1.1", "Googlebot/2.1", "facebookexternalhit/1.1"]) {
  test(agent + " 요청의 첫 head에 공개 화면별 검색 정보와 공유 주소가 있다", async () => {
    const descriptions = new Set();
    for (const [path, title, url] of pages) {
      const { body, head, headers } = await request(path, { "User-Agent": agent });
      assert.ok(head.includes(`<title>${title}</title>`), path);
      assert.ok(head.includes(`rel="canonical" href="${url}"`), path);
      assert.ok(head.includes(`property="og:url" content="${url}"`), path);
      assert.ok(head.includes(`name="twitter:title" content="${title}"`), path);
      assert.ok(head.includes(`property="og:image" content="${origin}/brand/baton-approved-icon.jpeg"`));
      const description = head.match(/name="description" content="([^"]+)"/)?.[1];
      assert.ok(description, path);
      descriptions.add(description);
      assert.equal(body.match(/rel="canonical"/g)?.length, 1, path);
      assert.ok(!body.includes('name="robots" content="noindex'), path);
      assert.doesNotMatch(headers.get("x-robots-tag") ?? "", /noindex/);
    }
    assert.equal(descriptions.size, pages.length);
  });
}

test("홈의 사이트 이름과 소유 확인 태그는 공개 설정과 일치한다", async () => {
  const { body, head } = await request("/?utm_source=local");
  const data = body.match(/<script type="application\/ld\+json">([^<]+)<\/script>/);
  assert.ok(data);
  assert.deepEqual(JSON.parse(data[1]), {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "바톤",
    alternateName: "Baton",
    url: origin,
  });
  assert.ok(head.includes(`rel="canonical" href="${origin}"`));
  for (const [name, value] of [
    ["google-site-verification", process.env.GOOGLE_SITE_VERIFICATION?.trim()],
    ["naver-site-verification", process.env.NAVER_SITE_VERIFICATION?.trim()],
  ]) {
    const tag = `name="${name}"`;
    assert.ok(value ? head.includes(`${tag} content="${value}"`) : !head.includes(tag), name);
  }
});

test("robots.txt가 공개 주소 세 개만 포함한 사이트맵을 가리킨다", async () => {
  const robots = await request("/robots.txt");
  assert.match(robots.body, /^User-Agent: \*$/m);
  assert.match(robots.body, /^Allow: \/$/m);
  assert.ok(robots.body.includes("Sitemap: " + origin + "/sitemap.xml"));
  const sitemap = await request("/sitemap.xml");
  assert.match(sitemap.headers.get("content-type"), /xml/);
  const urls = Array.from(sitemap.body.matchAll(/<loc>([^<]+)<\/loc>/g), (match) => match[1]);
  assert.deepEqual(urls.sort(), pages.map(([, , url]) => url).sort());
});

test("회원·인증·예시·미리보기 화면과 잘못된 안내 링크는 검색에서 제외한다", async () => {
  for (const path of [
    "/auth", "/account", "/instructor/profile", "/owner", "/proposals",
    "/notifications", "/admin", "/jobs", "/legal/privacy", "/?state=logged-in",
    "/?role=owner", "/guide", "/guide?role=unknown", "/guide?role=owner&mode=preview",
    "/guide?role=owner&role=instructor",
  ]) {
    const { head } = await request(path);
    assert.ok(head.includes('name="robots" content="noindex, nofollow"'), path);
    assert.ok(!head.includes('rel="canonical"') && !head.includes("-site-verification"), path);
  }
});

test("세션 쿠키가 있는 요청의 검색 제외 설정이 다음 비회원 요청에 남지 않는다", async () => {
  for (const [path] of pages) {
    const member = await request(path, { Cookie: "baton-board-preview=local-test" });
    assert.ok(member.head.includes('name="robots" content="noindex, nofollow"'), path);
    assert.ok(!member.head.includes("-site-verification"), path);
    const guest = await request(path);
    assert.ok(guest.head.includes('rel="canonical"'), path);
  }
});

test("회원용 응답은 검색에서 제외하고 비회원의 매칭 조회는 계속 404를 반환한다", async () => {
  const unread = await request("/notifications/unread");
  assert.match(unread.headers.get("x-robots-tag"), /noindex/);
  const status = await request("/matches/482131/interview-status", {}, 404);
  assert.match(status.headers.get("x-robots-tag"), /noindex/);
  const match = await request("/matches/482131", {}, 404);
  assert.ok(match.head.includes('name="robots" content="noindex'));
});
