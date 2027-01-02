import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test, { after, before } from "node:test";

const hostname = "127.0.0.1";
const server = createServer();
let app;

/** 다른 서버를 건드리지 않도록 OS가 배정한 로컬 포트에서 이번 빌드만 실행한다. */
async function startTestServer() {
  process.env.NODE_ENV = "production";
  const { default: next } = await import("next");
  server.listen(0, hostname);
  await once(server, "listening");
  app = next({ dev: false, hostname, port: server.address().port });
  await app.prepare();
  server.on("request", app.getRequestHandler());
}

/** 준비나 검증이 실패해도 이 테스트가 연 서버와 Next.js 자원을 정리한다. */
async function stopTestServer() {
  await server[Symbol.asyncDispose]();
  await app?.close();
}

before(startTestServer, { timeout: 30_000 });
after(stopTestServer);

const origin = "https://www.baton26.kr";
const defaultTitle = "바톤 | 학원과 강사를 잇는 비공개 매칭";
const defaultDescription =
  "바톤은 학원과 강사가 근무 조건을 먼저 확인하고 면접까지 이어가는 비공개 매칭 서비스입니다.";
const pages = [
  {
    path: "/",
    url: origin,
    title: "바톤 | 학원 강사 구인구직·비공개 매칭",
    description:
      "바톤은 학원과 강사의 근무 조건을 바탕으로 채용을 연결하는 비공개 매칭 서비스입니다. 서로 동의하면 면접까지 이어집니다.",
  },
  {
    path: "/guide?role=owner",
    url: origin + "/guide?role=owner",
    title: "학원 강사 채용 안내 – 구인 등록부터 면접 조율까지 | 바톤",
    description:
      "학원 인증과 구인 조건 등록 방법을 확인하세요. 추천받은 강사의 경력과 희망 조건을 익명으로 살펴보고 면접 일정을 조율하는 과정을 안내합니다.",
  },
  {
    path: "/guide?role=instructor",
    url: origin + "/guide?role=instructor",
    title: "학원 강사 구직 안내 – 내 조건에 맞는 공고 추천받기 | 바톤",
    description:
      "담당 과목과 희망 급여, 근무 지역을 등록하고 조건에 맞는 학원 채용 공고를 추천받는 방법을 알아보세요. 이름과 연락처는 면접 일정 확정 후 양쪽이 동의해야 공개됩니다.",
  },
];

/** 운영 주소로 요청을 보내거나 리다이렉트를 따라가지 않고 로컬 빌드만 읽는다. */
async function fetchLocal(path, headers = {}, status = 200) {
  const url = `http://${hostname}:${server.address().port}${path}`;
  const response = await fetch(url, {
    headers: { "User-Agent": "Yeti/1.1", ...headers },
    redirect: "manual",
    signal: AbortSignal.timeout(5000),
  });
  assert.equal(response.status, status, path);
  return response;
}

/** 텍스트 응답에서 검색 로봇이 처음 받는 head와 문서 전체를 구분한다. */
async function request(path, headers, status) {
  const response = await fetchLocal(path, headers, status);
  const body = await response.text();
  const head = body.match(/<head>([\s\S]*?)<\/head>/)?.[1] ?? "";
  return { body, head, headers: response.headers };
}

test("기본 파비콘은 브라우저와 검색용 크기 다섯 개를 담은 ICO로 응답한다", async () => {
  const response = await fetchLocal("/favicon.ico");
  assert.match(response.headers.get("content-type"), /^image\/(?:x-icon|vnd\.microsoft\.icon)\b/i);
  const icon = Buffer.from(await response.arrayBuffer());
  assert.deepEqual(icon.subarray(0, 4), Buffer.from([0, 0, 1, 0]));

  // ICO는 6바이트 헤더 뒤에 이미지별 16바이트 항목을 두고 256px을 0으로 기록한다.
  const count = icon.readUInt16LE(4);
  assert.equal(count, 5);
  const sizes = [];
  for (let index = 0; index < count; index++) {
    const entry = 6 + index * 16;
    const width = icon[entry] || 256;
    const height = icon[entry + 1] || 256;
    const length = icon.readUInt32LE(entry + 8);
    const offset = icon.readUInt32LE(entry + 12);
    assert.equal(width, height);
    assert.ok(offset >= 6 + count * 16 && length > 0 && offset + length <= icon.length);
    sizes.push(width);
  }
  assert.deepEqual(sizes.sort((a, b) => a - b), [16, 32, 48, 96, 256]);
});

for (const agent of ["Yeti/1.1", "Googlebot/2.1", "facebookexternalhit/1.1"]) {
  test(agent + " 요청의 첫 head에 공개 화면별 검색 정보와 공유 주소가 있다", async () => {
    const descriptions = new Set();
    for (const { path, title, description, url } of pages) {
      const { body, head, headers } = await request(path, { "User-Agent": agent });
      assert.ok(head.includes(`<title>${title}</title>`), path);
      const actualDescription = head.match(/name="description" content="([^"]+)"/)?.[1];
      assert.equal(actualDescription, description, path);
      if (path === "/") assert.ok(actualDescription.length <= 80, "홈 설명은 공백 포함 80자 이내");
      descriptions.add(actualDescription);
      const icons = head.match(/<link\b[^>]*\brel="(?:shortcut )?icon"[^>]*>/g) ?? [];
      assert.equal(icons.length, 1, path);
      assert.match(icons[0], /href="\/favicon\.ico(?:\?[^"]*)?"/, path);
      assert.ok(head.includes(`rel="canonical" href="${url}"`), path);
      assert.ok(head.includes(`property="og:url" content="${url}"`), path);
      assert.ok(head.includes(`property="og:title" content="${title}"`), path);
      assert.ok(head.includes(`property="og:description" content="${description}"`), path);
      assert.ok(head.includes(`name="twitter:title" content="${title}"`), path);
      assert.ok(head.includes(`name="twitter:description" content="${description}"`), path);
      assert.ok(head.includes(`property="og:image" content="${origin}/brand/baton-approved-icon.jpeg"`));
      assert.ok(head.includes(`name="twitter:image" content="${origin}/brand/baton-approved-icon.jpeg"`));
      assert.equal(body.match(/rel="canonical"/g)?.length, 1, path);
      assert.ok(!body.includes('name="robots" content="noindex'), path);
      assert.doesNotMatch(headers.get("x-robots-tag") ?? "", /noindex/);
    }
    assert.equal(descriptions.size, pages.length);
  });
}

/** 초기 표시와 무관한 스크립트·데이터는 빼고 브라우저가 바로 읽는 본문을 검사한다. */
function initialContent(body, path) {
  const html = body.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  const route = html.split('class="baton-route-content">')[1]?.split("<footer")[0];
  assert.ok(route, path);
  assert.doesNotMatch(route, /화면을 불러오는 중입니다\.|<[^>]+\shidden(?:[=>\s])/i, path);
  assert.equal(route.match(/<main\b/g)?.length, 1, path);
  assert.equal(route.match(/<h1\b/g)?.length, 1, path);
  return route;
}

test("일반 브라우저·Yeti·Googlebot 모두 스크립트 없이 공개 본문과 주요 링크를 받는다", async () => {
  for (const agent of ["Mozilla/5.0 Chrome/131.0", "Yeti/1.1", "Googlebot/2.1"]) {
    for (const { path } of pages) {
      const { body, headers } = await request(path, { "User-Agent": agent });
      assert.match(headers.get("cache-control"), /private.*no-store/, path);
      const content = initialContent(body, path);
      assert.ok(content.includes('href="/jobs"'), path);
      if (path === "/") {
        assert.match(content, /학원과 강사를 위한 비공개 매칭/);
        assert.match(content, /좋은 만남은/);
        assert.match(content, /바톤 이용 방법/);
        assert.match(content, /조건 비교 예시/);
        for (const role of ["owner", "instructor"])
          assert.ok(content.includes('href="/auth?mode=login&amp;role=' + role + '"'));
      } else {
        assert.equal(content.match(/<article\b/g)?.length, 6, path);
        assert.equal(content.match(/<details\b/g)?.length, 3, path);
        assert.equal(content.includes("<h3>학원 확인</h3>"), path.endsWith("=owner"));
        assert.equal(content.includes("<h3>희망 조건 등록</h3>"), path.endsWith("=instructor"));
        assert.match(content, /가입하고 시작하기/);
      }
    }
  }
});

test("로그인 확인 전에는 공통 설명만 보이고 쿠키·계정 메뉴·가입 권유는 노출하지 않는다", async () => {
  for (const { path } of pages) {
    for (const key of ["__Host-baton-access", "__Host-baton-refresh"]) {
      const { body, headers } = await request(path, { Cookie: key + "=private-local-marker" });
      const html = body.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
      assert.match(headers.get("cache-control"), /private.*no-store/, path);
      assert.doesNotMatch(body, /private-local-marker/);
      assert.doesNotMatch(html, /href="\/auth|href="\/account|가입하고 시작하기|좋은 만남은/);
      assert.doesNotMatch(html, /<div hidden[^>]*id="S:/);
      if (path === "/") {
        assert.match(html, /로그인 상태를 확인하고 있어요/);
        assert.match(html, /조건 비교 예시/);
      } else {
        assert.equal(initialContent(body, path).match(/<article\b/g)?.length, 6);
      }
    }
  }
});

test("공개 본문을 고르는 내부 경로는 직접 요청해도 검색 주소가 되지 않는다", async () => {
  for (const session of ["guest", "check"]) {
    for (const view of ["home", "owner", "instructor"]) {
      const { head } = await request("/public-view/" + session + "/" + view, {}, 404);
      assert.match(head, /name="robots" content="noindex/);
      assert.doesNotMatch(head, /rel="canonical"|-site-verification/);
    }
  }
});

/** 실제 HTML에 출력한 JSON-LD를 읽고 중복 선언을 검사한다. */
function websiteFrom(body) {
  const scripts = [...body.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)];
  assert.equal(scripts.length, 1);
  return JSON.parse(scripts[0][1]);
}

test("홈의 사이트 이름과 소유 확인 태그는 공개 설정과 일치한다", async () => {
  const { body, head } = await request("/?utm_source=local");
  const { publisher, ...website } = websiteFrom(body);
  assert.equal(publisher["@type"], "Organization");
  assert.deepEqual(website, {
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

test("홈 WebSite의 발행자는 공개된 사업장과 한국어 고객센터만 포함한다", async () => {
  const { body } = await request("/", { "User-Agent": "Googlebot/2.1" });
  const { publisher } = websiteFrom(body);
  const { email, telephone, address } = publisher;
  assert.match(email, /^[^\s@]+@[^\s@]+\.[^\s@]+$/);
  assert.match(telephone, /^\+82-10-\d{4}-\d{4}$/);
  assert.ok(address.streetAddress.trim());
  assert.deepEqual(publisher, {
    "@type": "Organization",
    "@id": origin + "/#organization",
    name: "바톤",
    alternateName: "Baton",
    legalName: "바톤",
    url: origin,
    logo: origin + "/brand/baton-approved-icon.jpeg",
    description: pages[0].description,
    email,
    telephone,
    address: {
      "@type": "PostalAddress",
      addressCountry: "KR",
      addressRegion: "경상북도",
      addressLocality: "구미시",
      streetAddress: address.streetAddress,
    },
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      availableLanguage: "ko",
      email,
      telephone,
    },
  });
  for (const { path } of pages.slice(1)) {
    assert.doesNotMatch((await request(path)).body, /type="application\/ld\+json"/);
  }
});

test("푸터의 사업자 정보와 각 화면의 고객센터 링크가 발행자 정보와 일치한다", async () => {
  const { body } = await request("/");
  const { address, email, telephone, legalName, url } = websiteFrom(body).publisher;
  const phone = telephone.replace(/^\+82-/, "0");
  const mail = 'href="mailto:' + email + '"';
  const footer = body.match(/<footer\b[^>]*class="site-footer business-footer"[^>]*>.*?<\/footer>/s)?.[0];
  assert.ok(footer);
  assert.match(footer, />사업자 정보<\/h2>/);
  assert.ok(footer.includes("<dt>상호명</dt><dd>" + legalName + "</dd>"));
  assert.match(footer, /<dt>대표자<\/dt><dd>[^<]+<\/dd>/);
  assert.match(footer, /<dt>사업자등록번호<\/dt><dd>\d{3}-\d{2}-\d{5}<\/dd>/);
  assert.match(footer, /<dt>유료직업소개사업 등록번호<\/dt><dd>제[\d-]+호<\/dd>/);
  assert.ok(footer.includes([address.addressRegion, address.addressLocality, address.streetAddress].join(" ")));
  assert.ok(footer.includes('href="' + url + '">' + new URL(url).host + "</a>"));
  assert.ok(footer.includes('href="tel:' + phone.replaceAll("-", "") + '"'));
  assert.ok(footer.includes(">" + phone + "</a>"));
  assert.ok(footer.includes(mail + ">" + email + "</a>"));
  assert.doesNotMatch(footer, /예시|입력 예정|통신판매업|직업정보제공사업|홍길동|000-00-00000|@baton\.example/);

  const auth = await request("/auth");
  assert.ok(auth.body.includes('class="auth-help-link" ' + mail));
  const header = auth.body.match(/<header\b.*?<\/header>/s)?.[0];
  assert.ok(header?.includes('href="/jobs">공고 둘러보기</a>'));
  const privacy = await request("/legal/privacy?tab=privacy");
  const article = privacy.body.match(/<article\b.*?<\/article>/s)?.[0];
  assert.ok(article?.includes(mail + ">" + email + "</a>"));
  assert.doesNotMatch(article, /예시 주소|@baton\.example/);
});

test("약관과 문의 링크를 직접 열거나 새로고침해도 선택한 문서와 고객센터 연락처가 일치한다", async () => {
  const { email, telephone } = websiteFrom((await request("/")).body).publisher;
  for (const [query, tab, title] of [
    ["terms", "terms", "서비스 이용약관"],
    ["contact", "contact", "고객센터 문의"],
    ["privacy", "privacy", "개인정보 처리방침"],
    ["other", "privacy", "개인정보 처리방침"],
    ["terms&tab=contact", "privacy", "개인정보 처리방침"],
  ]) {
    const { body, head } = await request("/legal/privacy?tab=" + query);
    const main = body.match(/<main\b.*?<\/main>/s)?.[0];
    assert.ok(main?.includes("<h2>" + title + "</h2>"), query);
    const active = main.match(/<a\b[^>]*aria-current="page"[^>]*>/g) ?? [];
    assert.equal(active.length, 1);
    assert.ok(active[0].includes('href="/legal/privacy?tab=' + tab + '"'));
    assert.ok(head.includes('name="robots" content="noindex'));
    if (tab === "contact") {
      assert.ok(main.includes('href="mailto:' + email + '"'));
      assert.ok(main.includes('href="tel:' + telephone.replace(/^\+82-/, "0").replaceAll("-", "") + '"'));
      assert.ok(main.includes("이전 화면으로"));
    }
  }
});

test("보호 화면 진입만 로그인 이유를 안내하고 허용한 복귀 주소를 가입과 재설정에도 전달한다", async () => {
  const target = encodeURIComponent("/notifications?tab=unread");
  const { body } = await request("/auth?returnTo=" + target);
  assert.ok(body.includes("로그인이 필요한 화면이에요"));
  for (const mode of ["login", "signup", "reset"]) {
    assert.ok(body.includes('href="/auth?mode=' + mode + '&amp;role=owner&amp;returnTo=' + target + '"'), mode);
  }
  const reset = await request("/auth?mode=reset&returnTo=" + target);
  assert.ok(reset.body.includes('href="/auth?mode=login&amp;role=owner&amp;returnTo=' + target + '"'));
  for (const next of ["", "/jobs", "/matches/482131", "//example.org", "/notifications?role=operator"]) {
    const result = await request("/auth?returnTo=" + encodeURIComponent(next));
    assert.ok(!result.body.includes("로그인이 필요한 화면이에요"), next);
    const links = result.body.match(/href="\/auth\?mode=[^"]+"/g) ?? [];
    assert.ok(links.length > 0);
    assert.equal(links.some((link) => link.includes("returnTo=")), next === "/jobs", next);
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
  assert.deepEqual(urls.sort(), pages.map(({ url }) => url).sort());
});

test("회원·인증·예시·미리보기 화면과 잘못된 안내 링크는 검색에서 제외한다", async () => {
  for (const path of [
    "/auth", "/account", "/instructor/profile", "/owner", "/proposals",
    "/notifications", "/admin", "/admin/email-deliveries", "/jobs", "/legal/privacy", "/?state=logged-in",
    "/?role=owner", "/guide", "/guide?role=unknown", "/guide?role=owner&mode=preview",
    "/guide?role=owner&role=instructor",
  ]) {
    const { head } = await request(path);
    assert.ok(head.includes('name="robots" content="noindex, nofollow"'), path);
    assert.ok(!head.includes('rel="canonical"') && !head.includes("-site-verification"), path);
    assert.ok(head.includes(`name="description" content="${defaultDescription}"`), path);
    if (path === "/account" || path === "/guide?role=owner&mode=preview") {
      assert.ok(head.includes(`<title>${defaultTitle}</title>`), path);
    }
  }
});

test("세션 쿠키가 있는 요청의 검색 제외 설정이 다음 비회원 요청에 남지 않는다", async () => {
  for (const { path, title, description } of pages) {
    for (const cookie of ["baton-board-preview", "__Host-baton-access", "__Host-baton-refresh"]) {
      const member = await request(path, { Cookie: cookie + "=local-test" });
      assert.ok(member.head.includes('name="robots" content="noindex, nofollow"'), path);
      assert.ok(member.head.includes(`<title>${defaultTitle}</title>`), path);
      assert.ok(member.head.includes(`name="description" content="${defaultDescription}"`), path);
      assert.ok(!member.head.includes("-site-verification"), path);
    }
    const guest = await request(path);
    assert.ok(guest.head.includes(`<title>${title}</title>`), path);
    assert.ok(guest.head.includes(`name="description" content="${description}"`), path);
    assert.ok(guest.head.includes('rel="canonical"'), path);
  }
});

test("공개 화면의 첫 조작 요소는 본문 바로가기이며 공고 제목과 필터도 본문 안에 있다", async () => {
  for (const path of ["/", "/auth", "/jobs", "/guide?role=owner", "/legal/privacy"]) {
    const { body } = await request(path);
    const control = body.match(/<(?:a|button|input|select|textarea)\b[^>]*>[^<]*/)?.[0];
    assert.match(control ?? "", /^<button\b[^>]*>본문 바로가기$/, path);
    const mains = body.match(/<main\b[^>]*>[\s\S]*?<\/main>/g) ?? [];
    assert.equal(mains.length, 1, path);
    if (path !== "/jobs") continue;
    assert.match(mains[0], /<h1>강사 채용공고<\/h1>/);
    assert.match(mains[0], /<button\b[^>]*aria-expanded="false"[^>]*aria-controls="job-filters"/);
    assert.match(mains[0], /<aside\b[^>]*id="job-filters"/);
    assert.match(mains[0], /<h2\b[^>]*aria-live="polite"/);
  }
});

test("로그인과 가입의 필수 입력 및 선택 동의를 구분한다", async () => {
  const signup = process.env.BATON_SIGNUP_ENABLED === "true";
  for (const path of signup ? ["/auth", "/auth?mode=signup"] : ["/auth"]) {
    const { body } = await request(path);
    const fields = body.match(/<input\b[^>]*>/g) ?? [];
    for (const type of ["email", "password"]) {
      const input = fields.find((field) => field.includes(`type="${type}"`));
      assert.match(input ?? "", /\srequired\b/);
      assert.ok(input.includes(`aria-labelledby="auth-${type}-label"`));
      assert.ok(body.includes(`id="auth-${type}-label"`));
    }
    const checks = fields.filter((field) => field.includes('type="checkbox"'));
    assert.deepEqual(checks.map((field) => /\srequired\b/.test(field)),
      path === "/auth" ? [false] : [true, false]);
  }
});

test("운영 게시판은 미리보기 주소와 쿠키에도 목록 HTML과 RSC에 예시를 보내지 않는다", async () => {
  const preview = "/jobs?mode=preview&role=instructor";
  for (const [path, headers] of [
    ["/jobs", {}],
    [preview, {}],
    [preview, { Cookie: "baton-board-preview=" + "a".repeat(64) }],
    [preview, { Cookie: "__Host-baton-refresh=test" }],
  ]) {
    const html = await request(path, headers);
    const rscPath = path + (path.includes("?") ? "&" : "?") + "_rsc";
    const rsc = await request(rscPath, { ...headers, RSC: "1" });
    assert.match(rsc.headers.get("content-type"), /text\/x-component/);
    for (const { body, headers } of [html, rsc]) {
      assert.match(headers.get("cache-control"), /no-store/);
      assert.doesNotMatch(body, /공고 둘러보기를 준비하고 있어요|BT-\d+|예시 공고 미리보기|jb-row|daysLeft|workRegionId/);
    }
    if (!headers.Cookie?.includes("__Host-")) assert.match(html.body, /공고를 불러오고 있어요/);
  }
});

test("잘못된 공개 번호와 관리용 번호는 같은 404 안내와 목록 링크만 반환한다", async () => {
  // 빈 _rsc는 경로를 다시 쓸 때 Next.js가 주소를 보정한다. 목록에서 이동할 때의 키로 첫 응답을 검사한다.
  const navigation = { RSC: "1", "Next-Url": "/jobs" };
  const initial = await request("/jobs", navigation, 307);
  const key = new URL(initial.headers.get("location"), origin).searchParams.get("_rsc");
  assert.ok(key);
  let first;
  for (const [id, headers] of [
    ["BT-0", {}],
    ["BT-01", {}],
    ["BT-2147483648", {}],
    ["job-101", {}],
    ["11111111-1111-4111-8111-111111111111", {}],
    ["BT-0", { Cookie: "__Host-baton-access=test" }],
    ["BT-0", { Cookie: "__Host-baton-refresh=test" }],
  ]) {
    const path = "/jobs/" + id;
    const html = await request(path, headers, 404);
    const main = html.body.match(/<main\b[^>]*>[\s\S]*?<\/main>/)?.[0] ?? "";
    assert.match(main, /공고를 찾을 수 없어요/);
    assert.match(main, /<a\b[^>]*href="\/jobs"[^>]*>공고 목록으로<\/a>/);
    assert.match(html.head, /name="robots" content="noindex, nofollow"/);
    first ??= main;
    assert.equal(main, first, path);
    const rsc = await request(
      path + "?mode=preview&_rsc=" + encodeURIComponent(key),
      { ...headers, ...navigation },
      404,
    );
    assert.match(rsc.headers.get("content-type"), /text\/x-component/);
    for (const response of [html, rsc]) {
      assert.match(response.headers.get("cache-control"), /no-store/);
      assert.match(response.body, /공고 목록으로/);
      // Next.js 라우터가 요청 경로에 넣는 번호와 실제 공고 데이터는 구분한다.
      assert.doesNotMatch(response.body, /익명 공고 ·|모집 조건|요일별 근무 시간|daysLeft/);
    }
  }
});

test("공고 상세의 404는 주소 이동 없이 전용 화면을 지정하고 일반 404는 홈으로 연결한다", async () => {
  const detail = await request("/jobs/BT-0?mode=preview", { "User-Agent": "Mozilla/5.0" }, 404);
  // 상태만 404로 넘긴 이전 구현도 로컬에서는 같은 HTML이 나와서 실제 연결 대상까지 확인한다.
  const rewrite = detail.headers.get("x-middleware-rewrite");
  assert.ok(rewrite);
  const destination = new URL(rewrite);
  assert.equal(destination.pathname, "/jobs/unavailable");
  assert.equal(destination.search, "");
  assert.equal(detail.headers.has("location"), false);

  const notice = await request(destination.pathname, {}, 404);
  assert.equal(notice.headers.has("x-middleware-rewrite"), false);
  assert.match(notice.body, /공고 목록으로/);

  const other = await request("/missing-page", {}, 404);
  assert.match(other.body, /바톤 홈으로 이동/);
  assert.doesNotMatch(other.body, /공고 목록으로/);
});

// 공용 푸터의 문의 주소는 허용하고, 회원용 예시 데이터만 검사한다.
const privateFixtures = /한길학원|김하늘|익명 프로필 A|(?:owner|instructor|time|duties)@baton\.example|내 구인 현황|내 추천 현황|인증 검수 대기/;

test("운영 빌드에서는 주소나 예시 쿠키만으로 회원 페이지와 가상 계정을 열 수 없다", async () => {
  const headers = { Cookie: "baton-board-preview=" + "a".repeat(64) };
  for (const path of [
    "/owner?role=owner", "/owner/jobs/job-101", "/owner/jobs/new",
    "/instructor/profile?role=instructor", "/account", "/proposals", "/notifications",
    "/admin", "/admin/verifications/verification-101", "/admin/matches/match-101",
  ]) {
    const { body } = await request(path, headers);
    assert.match(body, /\/auth\?returnTo=/, path);
    assert.doesNotMatch(body, privateFixtures, path);
  }
  const login = await request("/auth?role=operator", headers);
  assert.doesNotMatch(login.body, /개발용 미리보기|원장 예시 계정|강사 예시 계정/);
  const mail = await request("/auth?mode=verified", headers);
  assert.doesNotMatch(mail.body, /이메일 인증이 완료됐어요/);
});

test("로그인 전 추천·면접 링크는 허용된 목적지만 담아 인증 화면으로 보낸다", async () => {
  const id = "73e3e07a-c03b-4361-894f-d8149c86bc0e";
  for (const [path, destination] of [
    ["/matches/" + id, "/matches/" + id],
    ["/interviews?match=" + id, "/interviews?match=" + id],
    ["/interviews?tab=results&role=owner", "/interviews?tab=results"],
    ["/interviews?match=482131", "/interviews"],
    ["/interviews?match=" + id + "&match=" + id, "/interviews"],
  ]) {
    const { body } = await request(path);
    const redirect = body.match(/\/auth\?returnTo=([\w%-]+)/);
    assert.equal(redirect?.[1], encodeURIComponent(destination), path);
    assert.doesNotMatch(body, privateFixtures, path);
  }
});

test("비밀번호 재설정은 공개 입력 폼만 제공하고 주소만으로 발송이나 변경을 확정하지 않는다", async () => {
  for (const headers of [{}, { Cookie: "__Host-baton-access=local-test" }]) {
    const { body, head } = await request("/auth?mode=reset", headers);
    assert.ok(head.includes('name="robots" content="noindex, nofollow"'));
    assert.match(body, /재설정 메일 보내기/);
    assert.doesNotMatch(body, /준비 중이에요|받은 메일 예시|비밀번호를 변경했어요/);
  }
  for (const mode of ["sent", "password", "recovery", "changed", "invalid"]) {
    const { body } = await request("/auth?mode=" + mode);
    assert.doesNotMatch(body, /재설정 요청을 접수했어요|비밀번호를 변경했어요|새 비밀번호를 입력해 주세요|받은 메일 예시/);
  }
});

test("운영 가입 화면은 서버에서 허용할 때만 제출할 수 있고 미리보기 옵션으로 열 수 없다", async () => {
  const { body } = await request("/auth?mode=signup&role=operator&signupEnabled=true");
  const submit = body.match(/<button[^>]*type="submit"[^>]*>이메일로 가입하기/);
  assert.ok(submit);
  const enabled = process.env.BATON_SIGNUP_ENABLED === "true";
  assert.equal(submit[0].includes("disabled"), !enabled);
  assert.equal(body.includes("회원가입은 준비 중이에요"), !enabled);
  assert.doesNotMatch(body, /개발용 미리보기|인증 메일을 보냈어요|이메일 인증이 완료됐어요/);
});

test("실제 쿠키의 존재만으로 개인 데이터가 HTML이나 서버 컴포넌트 응답에 포함되지 않는다", async () => {
  const Cookie = "__Host-baton-access=invalid; baton-board-preview=" + "b".repeat(64);
  for (const path of ["/owner", "/instructor/profile", "/admin/verifications/verification-101", "/admin/matches/match-101"]) {
    for (const headers of [{ Cookie }, { Cookie, RSC: "1" }]) {
      // Next.js가 RSC 요청에 붙이는 캐시 구분자를 명시해 외부 리다이렉트를 따라가지 않는다.
      const response = await request(headers.RSC ? path + "?_rsc" : path, headers);
      if (headers.RSC) assert.match(response.headers.get("content-type"), /text\/x-component/, path);
      assert.match(response.headers.get("cache-control"), /no-store/, path);
      assert.doesNotMatch(response.body, privateFixtures, path);
    }
  }
  for (const path of ["/matches/482131", "/matches/999999", "/owner/jobs/job-101/candidates/teacher-482131"])
    await request(path, { Cookie }, 404);
});

test("회원용 응답은 검색에서 제외하고 비회원의 매칭 조회는 계속 404를 반환한다", async () => {
  const unread = await request("/notifications/unread");
  assert.match(unread.headers.get("x-robots-tag"), /noindex/);
  const status = await request("/matches/482131/interview-status", {}, 404);
  assert.match(status.headers.get("x-robots-tag"), /noindex/);
  const match = await request("/matches/482131", {}, 404);
  assert.ok(match.head.includes('name="robots" content="noindex'));
  const unknown = await request("/matches/999999", {}, 404);
  const notice = match.body.match(/<main class="missing-page">.*?<\/main>/s)?.[0];
  assert.ok(notice?.includes("이전 화면으로"));
  assert.ok(notice.includes("바톤 홈으로 이동"));
  assert.ok(unknown.body.includes(notice));
  assert.doesNotMatch(notice, /482131|권한|추천|매칭/);
});

test("운영 소개에는 조건 예시만 표시하고 양측 동의와 원장 일정 확정을 구분한다", async () => {
  const { body } = await request("/");
  assert.match(body, /조건 비교 예시/);
  assert.match(body, /원장님이 면접 일시와 장소를 확정해요/);
  assert.match(body, /면접 일정을 확정한 뒤 양쪽 모두 동의할 때만 공개돼요/);
  assert.doesNotMatch(body, /(?:TC|AC)-\d{6}|BT-\d+|양측 확정/);
  for (const path of ["/guide?role=owner", "/guide?role=instructor"]) {
    const guide = await request(path);
    assert.match(guide.body, /원장 일정 확정 → 양측 정보 공개 동의/);
  }
});

test("구글·네이버 로그인과 가입은 각 서버 설정을 따르며 쿼리로 열 수 없다", async () => {
  for (const mode of ["login", "signup"]) {
    const { body } = await request(
      "/auth?mode=" + mode + "&googleEnabled=true&naverEnabled=true&action=social-signup",
    );
    const social = body.match(
      /<div class="auth-social-grid"[\s\S]*?<\/button>\s*<\/div>/,
    )?.[0];
    assert.ok(social);
    const signup = process.env.BATON_SIGNUP_ENABLED === "true";
    const allowed = mode === "login" || signup;
    const google = allowed && process.env.BATON_GOOGLE_ENABLED === "true";
    const naver = allowed && process.env.BATON_NAVER_ENABLED === "true";
    assert.equal(
      (social.match(/<button[^>]*disabled/g) ?? []).length,
      3 - Number(google) - Number(naver),
    );
    assert.equal(social.includes("Google로 계속하기"), google);
    assert.equal(social.includes("네이버로 계속하기"), naver);
    assert.match(social, /aria-label="카카오 준비 중"/);
    assert.equal(
      body.includes("기존 회원만 로그인"),
      (google || naver) && !signup,
    );
    assert.doesNotMatch(
      body,
      /가입 완료하기|accounts\.google\.com|nid\.naver\.com|authorizationUrl/,
    );
    if (mode === "login")
      assert.equal(body.indexOf('type="email"') > body.indexOf(social), google || naver);
    if (mode === "signup" && process.env.BATON_SIGNUP_ENABLED !== "true") {
      assert.match(body, /기존 계정으로 로그인/);
      assert.doesNotMatch(body, /<input[^>]*type="(?:email|password)"/);
    }
  }
});

test("회원·운영자의 하위 경로도 운영 빌드에서 시연용 기록과 개인정보가 내려가지 않는다", async () => {
  const Cookie = "baton-board-preview=" + "a".repeat(64);
  const restricted =
    /QA-근거|강사 확인 대기|양측 열람 종료|010-0000-1042|연락처 복사|운영자 전용 이력|history@baton\.example|신고 사유를 적어 주세요|동의한 v0\.1|가입할 때 동의한 항목|동의 이력이 없어요/;
  for (const path of [
    "/account?state=safety",
    "/account?state=consents",
    "/account?state=consents-changed",
    "/account?state=consents-error",
    "/account?state=alerts",
    "/notifications?tab=interview",
    "/admin/matches/482131/result?state=operator-past",
    "/admin/reports/report-101",
    "/admin/reports/report-102",
  ]) {
    const { body, head } = await request(path, { Cookie });
    assert.match(head, /name="robots" content="noindex/, path);
    assert.doesNotMatch(body, restricted, path);
    assert.doesNotMatch(body, privateFixtures, path);
  }
  for (const suffix of ["result", "schedule", "disclosure"]) {
    const visible = [];
    for (const id of ["482131", "482510", "999999"]) {
      const path = "/matches/" + id + "/" + suffix;
      const { body, head } = await request(path, { Cookie }, 404);
      assert.match(head, /name="robots" content="noindex/, path);
      assert.doesNotMatch(body, restricted, path);
      const notice = body.match(/<main class="missing-page">.*?<\/main>/s)?.[0];
      assert.ok(notice, path);
      visible.push(notice);
    }
    assert.equal(new Set(visible).size, 1, suffix);
  }
});

test("운영에서는 검토용 약관을 요청해도 현행 가입 설정만 표시한다",async () => {
  for (const state of ["consents", "consents-changed"]) {
    const { body } = await request("/auth?mode=signup&state=" + state);
    assert.ok(!body.includes("실제 가입이나 정보 저장은"));
    assert.ok(!body.includes("만 19세 이상입니다."));
  }
});
