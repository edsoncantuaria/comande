export class AppError extends Error {
  statusCode: number;
  code: string;
  tip?: string;

  constructor(statusCode: number, code: string, message: string, tip?: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.tip = tip;
    this.name = "AppError";
  }
}

export function badRequest(message: string, code = "bad_request", tip?: string): AppError {
  return new AppError(400, code, message, tip);
}

export function unauthorized(message = "Não autenticado.", tip?: string): AppError {
  return new AppError(401, "unauthorized", message, tip ?? "Entre na sua conta para continuar.");
}

export function forbidden(message = "Sem permissão.", tip?: string): AppError {
  return new AppError(403, "forbidden", message, tip);
}

export function notFound(message = "Não encontrado.", tip?: string): AppError {
  return new AppError(404, "not_found", message, tip);
}

export function conflict(message: string, code = "conflict", tip?: string): AppError {
  return new AppError(409, code, message, tip);
}

export function tooMany(
  message = "Muitas tentativas. Tente de novo em instantes.",
  tip = "Aguarde um minuto antes de tentar outra vez.",
): AppError {
  return new AppError(429, "rate_limited", message, tip);
}
