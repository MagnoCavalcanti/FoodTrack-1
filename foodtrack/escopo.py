def filtrar_por_restaurante(qs, user, campo, restaurante_id=None):
    """Limita a consulta ao restaurante do usuário logado.

    Superusuário fica de fora do filtro e administra os dados de todas as
    empresas. Se ele informar um restaurante, a consulta fica só nesse.
    """
    if user.is_superuser:
        if restaurante_id is None:
            return qs
        if campo == 'pk':
            return qs.filter(pk=restaurante_id)
        return qs.filter(**{campo: restaurante_id})
    # pk compara com o id. Os demais campos são a foreign key do restaurante.
    if campo == 'pk':
        return qs.filter(pk=user.restaurante_id)
    return qs.filter(**{campo: user.restaurante})
