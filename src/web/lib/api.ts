export class ApiError extends Error {
  status: number;
  code: string;
  tip?: string;

  constructor(status: number, code: string, message: string, tip?: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.tip = tip;
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const err = data as { message?: string; error?: string; tip?: string } | null;
    throw new ApiError(
      res.status,
      err?.error ?? "error",
      err?.message ?? "Erro inesperado.",
      err?.tip,
    );
  }
  return data as T;
}

export async function apiForm<T>(path: string, form: FormData): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    credentials: "same-origin",
    body: form,
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const err = data as { message?: string; error?: string; tip?: string } | null;
    throw new ApiError(
      res.status,
      err?.error ?? "error",
      err?.message ?? "Erro inesperado.",
      err?.tip,
    );
  }
  return data as T;
}
