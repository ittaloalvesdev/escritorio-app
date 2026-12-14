/**
 * Roda antes do primeiro desenho para aplicar claro/escuro sem "piscar".
 * A preferência fica em cookie + localStorage nesta etapa; na Etapa 2
 * passa a ser lida da conta do usuário (profiles.theme_preference).
 */
export const THEME_STORAGE_KEY = "theme-mode";

const script = `(function(){try{var m=localStorage.getItem("${THEME_STORAGE_KEY}")||"system";var d=m==="dark"||(m==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light";}catch(e){}})();`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
