import { afterEach, describe, expect, it, vi } from "vitest";
import PreveriScenarij from "../../e2e/porocilo";

function izid(status = "passed", stevilo = 1, ponovitve = 1, oznaka = "01") {
  vi.stubEnv("E2E_OZNAKA", "01");
  const porocilo = new PreveriScenarij();
  const primer = { title: "E2E-" + oznaka + " Primer", expectedStatus: "passed",
    results: Array.from({ length: ponovitve }, () => ({ status })) };
  type Zacetek = Parameters<PreveriScenarij["onBegin"]>;
  porocilo.onBegin({} as Zacetek[0], {
    allTests: () => Array.from({ length: stevilo }, () => primer),
  } as unknown as Zacetek[1]);
  return porocilo.onEnd({ status: "passed", startTime: new Date(), duration: 1 });
}

describe("Potrditev posameznega rezultata Playwright", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("dovoli samo en uspeh pričakovanega scenarija", async () => {
    expect(await izid()).toBeUndefined();
  });
  it("zavrne preskok, napačno oznako, ponovitve in manjkajoč ali podvojen test", async () => {
    for (const rezultat of [izid("skipped"), izid("failed"), izid("passed", 1, 1, "02"),
      izid("passed", 1, 2), izid("passed", 0), izid("passed", 2)]) {
      expect(await rezultat).toEqual({ status: "failed" });
    }
  });
});
