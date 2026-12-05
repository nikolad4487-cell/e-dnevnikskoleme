import assert from "node:assert/strict";
import { test } from "node:test";
import type { Request, Response } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import { schoolHealthRoster } from "../server/registrar/schoolHealthRoster.js";

test("school roster uses only the configured school and requires a server token", async () => {
  const priorToken = process.env.SCHOOL_HEALTH_ROSTER_TOKEN;
  const priorSchool = process.env.SCHOOL_HEALTH_ROSTER_SCHOOL_ID;
  const token = "test-token-for-fictional-school-only";
  process.env.SCHOOL_HEALTH_ROSTER_TOKEN = token;
  process.env.SCHOOL_HEALTH_ROSTER_SCHOOL_ID = "test-school";
  const calls: unknown[] = [];
  const handler = schoolHealthRoster({
    rpc: async (name: string, args: unknown) => {
      calls.push([name, args]);
      return { data: { students: [] }, error: null };
    },
  } as unknown as SupabaseClient);

  async function request(authorization: string, query: Request["query"]) {
    let code = 200;
    const response = {
      setHeader: (name: string, value: string) => {
        assert.equal(name, "Cache-Control");
        assert.equal(value, "no-store");
      },
      status: (status: number) => {
        code = status;
        return response;
      },
      json: () => undefined,
    };
    await handler({ get: () => authorization, query } as unknown as Request, response as unknown as Response);
    return code;
  }
  try {
    assert.equal(await request("Bearer wrong", { class_id: "1A" }), 401);
    assert.equal(await request("Bearer " + token, { class_id: ["1A", "1B"] }), 400);
    assert.equal(await request("Bearer " + token, { class_id: "1A", school_id: "other-school" }), 200);
    assert.deepEqual(calls, [["school_health_roster", { _school: "test-school", _class: "1A" }]]);
  } finally {
    if (priorToken === undefined) delete process.env.SCHOOL_HEALTH_ROSTER_TOKEN;
    else process.env.SCHOOL_HEALTH_ROSTER_TOKEN = priorToken;
    if (priorSchool === undefined) delete process.env.SCHOOL_HEALTH_ROSTER_SCHOOL_ID;
    else process.env.SCHOOL_HEALTH_ROSTER_SCHOOL_ID = priorSchool;
  }
});
