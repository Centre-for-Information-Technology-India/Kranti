import assert from "node:assert/strict";
import test from "node:test";

import { incidentReportsEnabled } from "./incident-reports";

const flag = "NEXT_PUBLIC_KRANTI_INCIDENT_REPORTS_ENABLED";

test("incident reports are paused unless the flag is exactly true", () => {
  const original = process.env[flag];
  try {
    delete process.env[flag];
    assert.equal(incidentReportsEnabled(), false);
    for (const value of ["", "false", "1", "TRUE", "yes", " true"]) {
      process.env[flag] = value;
      assert.equal(incidentReportsEnabled(), false, `"${value}" must not enable reports`);
    }
    process.env[flag] = "true";
    assert.equal(incidentReportsEnabled(), true);
  } finally {
    if (original === undefined) delete process.env[flag];
    else process.env[flag] = original;
  }
});
