/** Textos dos avisos que chegam por ?erro= e ?aviso=. Códigos desconhecidos são ignorados. */
export const ERRORS: Record<string, string> = {
  config: "O login ainda não foi configurado neste servidor.",
  expirado: "Esse login expirou ou começou em outra janela. Tente de novo.",
  cancelado: "Você cancelou o login na Steam.",
  invalido: "A Steam não confirmou esse login. Tente de novo.",
  steam: "A Steam não respondeu. Tente em alguns minutos.",
  sessao: "A Steam confirmou, mas não deu para entrar. Tente de novo.",
  ocupada: "Essa Steam já está em outra conta do Platin.ai. Entre naquela conta para usar.",
  outra: "Sua conta já tem outra Steam conectada.",
  semconta: "Essa Steam ainda não está em nenhuma conta do Platin.ai. Crie sua conta e conecte a Steam.",
  muitas: "Muitas tentativas seguidas. Espere alguns minutos.",
  link: "Esse link já foi usado ou venceu. Peça um novo.",
};
export const NOTICES: Record<string, string> = {
  steam: "Essa Steam ainda não está em nenhuma conta do Platin.ai. Crie sua conta e depois conecte a Steam.",
  confirmado: "E-mail confirmado. Agora é só entrar.",
  senha: "Senha trocada. Os outros aparelhos precisam entrar de novo.",
};
