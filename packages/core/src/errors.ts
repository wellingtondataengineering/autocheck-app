/** Erro de regra de negócio: a mensagem pode ser mostrada à pessoa. */
export class AppError extends Error {
  constructor(public code: string, message: string, public status = 400) {
    super(message);
    this.name = 'AppError';
  }
}
export const notFound = (what = 'Registro') => new AppError('nao_encontrado', `${what} não encontrado.`, 404);
export const forbidden = () => new AppError('sem_permissao', 'Você não tem permissão para esta ação.', 403);
export const unauthorized = () => new AppError('sessao_invalida', 'Sua sessão terminou. Entre de novo.', 401);
export const conflict = (m: string) => new AppError('conflito', m, 409);
