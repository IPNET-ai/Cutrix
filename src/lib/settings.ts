import { cache } from "react";
import { db } from "./db";

export const getSettings = cache(() => db.settings.upsert({ where: { id: 1 }, create: {}, update: {} }));
