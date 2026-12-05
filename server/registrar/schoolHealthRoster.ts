import { createHash, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";

export function schoolHealthRoster(database: SupabaseClient) {
  return async (req: Request, res: Response) => {
    res.setHeader("Cache-Control", "no-store");
    const token = process.env.SCHOOL_HEALTH_ROSTER_TOKEN;
    const school = process.env.SCHOOL_HEALTH_ROSTER_SCHOOL_ID;
    if (!token || token.length < 32 || !school || !database)
      return res.status(503).json({ error: "Prijenos učenika nije konfiguriran." });

    const hash = (value: string) => createHash("sha256").update(value).digest();
    if (!timingSafeEqual(hash(req.get("authorization") ?? ""), hash("Bearer " + token)))
      return res.status(401).json({ error: "Pristup je odbijen." });

    const classId = req.query.class_id;
    if (classId !== undefined && (typeof classId !== "string" || !classId.trim() || classId.length > 200))
      return res.status(400).json({ error: "Neispravna oznaka razreda." });

    const { data, error } = await database.rpc("school_health_roster", {
      _school: school,
      _class: classId ?? null,
    });
    if (error) return res.status(503).json({ error: "Dohvat popisa učenika nije uspio." });
    if (!data) return res.status(404).json({ error: "Razred nije dostupan." });
    return res.json(data);
  };
}
