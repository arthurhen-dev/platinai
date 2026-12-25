/** Textos dos avisos que chegam por ?erro= e ?aviso=. Códigos desconhecidos são ignorados. */
export const ERRORS: Record<string, string> = {
  config: "O login ainda não foi configurado neste servidor.",
  expirado: "Login expirado. Tente novamente.",
  cancelado: "Login na Steam cancelado.",
  invalido: "A Steam não confirmou o login. Tente novamente.",
  steam: "A Steam não respondeu. Tente novamente em alguns minutos.",
  sessao: "Não foi possível concluir o login. Tente novamente.",
  ocupada: "Esta Steam já está vinculada a outra conta do Platin.ai.",
  outra: "Já existe outra Steam conectada.",
  semconta: "Esta Steam não está vinculada a uma conta do Platin.ai. Crie uma conta para conectá-la.",
  muitas: "Muitas tentativas. Aguarde alguns minutos.",
  link: "Link expirado. Solicite um novo.",
};
export const NOTICES: Record<string, string> = {
  steam: "Esta Steam não está vinculada a uma conta do Platin.ai. Crie uma conta para conectá-la.",
  confirmado: "E-mail confirmado. Entre para continuar.",
  senha: "Senha alterada. Os outros aparelhos foram desconectados.",
};
