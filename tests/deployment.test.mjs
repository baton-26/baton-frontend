import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

/** 별도 프로세스에서 빌드 환경을 바꿔도 다른 테스트의 Next 설정은 유지한다. */
function readConfig(docker, id) {
  return spawnSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `import config from "./next.config.ts";
       console.log(JSON.stringify([config.output, config.deploymentId]));`,
    ],
    {
      env: { BATON_DOCKER: docker, BATON_DEPLOYMENT_ID: id },
      encoding: "utf8",
    },
  );
}

test("독립 실행 이미지에만 커밋 SHA를 배포 버전으로 사용한다", () => {
  const sha = "0123456789abcdef".repeat(2) + "76543210";
  assert.deepEqual(JSON.parse(readConfig("1", sha).stdout), ["standalone", sha]);
  assert.deepEqual(JSON.parse(readConfig("1", "").stdout), ["standalone", null]);
  assert.deepEqual(JSON.parse(readConfig("", sha).stdout), [null, null]);
});

test("잘린 SHA와 브랜치 이름을 배포 버전으로 사용하지 않는다", () => {
  for (const id of ["a".repeat(39), "release", "A".repeat(40)]) {
    const result = readConfig("1", id);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /전체 Git 커밋 SHA/);
  }
});
