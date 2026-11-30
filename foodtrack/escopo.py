from rest_framework.exceptions import ValidationError

from .models import Restaurante


def id_restaurante_pedido(request):
    """Id do restaurante pedido pelo superusuário.

    Usuário comum devolve None: o filtro usa o vínculo da conta e ignora
    o parâmetro, para que ele não consulte outra empresa.
    """
    user = getattr(request, 'user', None)
    if user is None or not user.is_authenticated or not user.is_superuser:
        return None
    bruto = request.query_params.get('restaurante')
    if bruto in (None, ''):
        raise ValidationError({'restaurante': 'Informe o id do restaurante.'})
    try:
        restaurante_id = int(bruto)
    except (TypeError, ValueError):
        raise ValidationError({
            'restaurante': 'Informe o id do restaurante como número inteiro.',
        }) from None
    if not Restaurante.objects.filter(pk=restaurante_id).exists():
        raise ValidationError({'restaurante': 'Restaurante não encontrado.'})
    return restaurante_id


def filtrar_por_restaurante(qs, user, campo, restaurante_id=None):
    """Limita a consulta ao restaurante desta requisição.

    O superusuário não tem empresa fixa: o id vem de ?restaurante=.
    Sem usuário autenticado (geração do schema, por exemplo) a consulta fica vazia.
    """
    if not getattr(user, 'is_authenticated', False):
        return qs.none()
    if user.is_superuser:
        if restaurante_id is None:
            raise ValidationError({'restaurante': 'Informe o id do restaurante.'})
        alvo = restaurante_id
    else:
        alvo = user.restaurante_id
    if campo == 'pk':
        return qs.filter(pk=alvo)
    return qs.filter(**{f'{campo}_id': alvo})


def restaurante_pedido(user, restaurante_id):
    """Instância do restaurante em que a requisição está operando."""
    if not user.is_superuser:
        return user.restaurante
    if restaurante_id is None:
        raise ValidationError({'restaurante': 'Informe o id do restaurante.'})
    try:
        return Restaurante.objects.get(pk=restaurante_id)
    except Restaurante.DoesNotExist:
        raise ValidationError({'restaurante': 'Restaurante não encontrado.'}) from None
