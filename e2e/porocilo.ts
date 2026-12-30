import type { FullConfig, FullResult, Reporter, Suite } from "@playwright/test/reporter";

// Uspeh ukaza Playwright sam po sebi ne izključuje preskoka.
export default class PreveriScenarij implements Reporter {
  private zbirka!: Suite;

  onBegin(_config: FullConfig, zbirka: Suite) {
    this.zbirka = zbirka;
  }

  async onEnd(izid: FullResult) {
    const testi = this.zbirka.allTests();
    const prvi = testi[0];
    if (izid.status !== "passed" || testi.length !== 1 ||
        !prvi.title.startsWith("E2E-" + process.env.E2E_OZNAKA + " ") ||
        prvi.expectedStatus !== "passed" || prvi.results.length !== 1 || prvi.results[0].status !== "passed") {
      return { status: "failed" as const };
    }
  }
}
