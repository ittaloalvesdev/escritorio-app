-- Funções de gatilho e utilitárias não devem ser chamadas pela API.
revoke execute on function
  public.audit_row(),
  public.guard_office_members(),
  public.handle_new_user(),
  public.touch_updated_at(),
  public.reserved_slug(text)
from public, anon, authenticated;
