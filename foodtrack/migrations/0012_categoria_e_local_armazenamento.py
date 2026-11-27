from django.db import migrations, models
import django.db.models.deletion


def vincular_textos(apps, schema_editor):
    """Copia os textos atuais para as tabelas do restaurante e aponta os registros."""
    Alimento = apps.get_model('foodtrack', 'Alimento')
    Estoque = apps.get_model('foodtrack', 'Estoque')
    Categoria = apps.get_model('foodtrack', 'Categoria')
    LocalArmazenamento = apps.get_model('foodtrack', 'LocalArmazenamento')
    categorias = {}
    for alimento in Alimento.objects.all().iterator():
        nome = (alimento.categoria_texto or '').strip() or 'Sem categoria'
        chave = (alimento.restaurante_id, nome)
        categoria = categorias.get(chave)
        if categoria is None:
            categoria = Categoria.objects.create(nome=nome, restaurante_id=alimento.restaurante_id)
            categorias[chave] = categoria
        alimento.categoria_id = categoria.id
        alimento.save(update_fields=['categoria'])

    locais = {}
    for estoque in Estoque.objects.all().iterator():
        restaurante_id = Alimento.objects.values_list('restaurante_id', flat=True).get(pk=estoque.alimento_id)
        nome = (estoque.localizacao_texto or '').strip() or 'Sem local'
        chave = (restaurante_id, nome)
        local = locais.get(chave)
        if local is None:
            local = LocalArmazenamento.objects.create(nome=nome, restaurante_id=restaurante_id)
            locais[chave] = local
        estoque.localizacao_id = local.id
        estoque.save(update_fields=['localizacao'])


def restaurar_textos(apps, schema_editor):
    """Devolve o nome da categoria e do local para os campos de texto."""
    Alimento = apps.get_model('foodtrack', 'Alimento')
    Estoque = apps.get_model('foodtrack', 'Estoque')
    Categoria = apps.get_model('foodtrack', 'Categoria')
    LocalArmazenamento = apps.get_model('foodtrack', 'LocalArmazenamento')
    nomes_categoria = dict(Categoria.objects.values_list('id', 'nome'))
    nomes_local = dict(LocalArmazenamento.objects.values_list('id', 'nome'))
    for alimento in Alimento.objects.all().iterator():
        alimento.categoria_texto = nomes_categoria.get(alimento.categoria_id, '')
        alimento.save(update_fields=['categoria_texto'])
    for estoque in Estoque.objects.all().iterator():
        estoque.localizacao_texto = nomes_local.get(estoque.localizacao_id, '')
        estoque.save(update_fields=['localizacao_texto'])


class Migration(migrations.Migration):

    dependencies = [
        ('foodtrack', '0011_perfil_administrador_do_site'),
    ]

    operations = [
        migrations.CreateModel(
            name='Categoria',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('nome', models.CharField(max_length=60)),
                ('restaurante', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='categorias', to='foodtrack.restaurante')),
            ],
            options={
                'ordering': ['nome'],
            },
        ),
        migrations.CreateModel(
            name='LocalArmazenamento',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('nome', models.CharField(max_length=150)),
                ('restaurante', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='locais_armazenamento', to='foodtrack.restaurante')),
            ],
            options={
                'ordering': ['nome'],
            },
        ),
        migrations.AddConstraint(
            model_name='categoria',
            constraint=models.UniqueConstraint(fields=('restaurante', 'nome'), name='categoria_nome_unico_no_restaurante', violation_error_message='Este restaurante já tem uma categoria com esse nome.'),
        ),
        migrations.AddConstraint(
            model_name='localarmazenamento',
            constraint=models.UniqueConstraint(fields=('restaurante', 'nome'), name='local_nome_unico_no_restaurante', violation_error_message='Este restaurante já tem um local com esse nome.'),
        ),
        migrations.RenameField(
            model_name='alimento',
            old_name='categoria',
            new_name='categoria_texto',
        ),
        migrations.RenameField(
            model_name='estoque',
            old_name='localizacao',
            new_name='localizacao_texto',
        ),
        migrations.AddField(
            model_name='alimento',
            name='categoria',
            field=models.ForeignKey(null=True, on_delete=django.db.models.deletion.PROTECT, related_name='alimentos', to='foodtrack.categoria'),
        ),
        migrations.AddField(
            model_name='estoque',
            name='localizacao',
            field=models.ForeignKey(null=True, on_delete=django.db.models.deletion.PROTECT, related_name='estoques', to='foodtrack.localarmazenamento'),
        ),
        migrations.RunPython(vincular_textos, restaurar_textos),
        migrations.AlterField(
            model_name='alimento',
            name='categoria',
            field=models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='alimentos', to='foodtrack.categoria'),
        ),
        migrations.AlterField(
            model_name='estoque',
            name='localizacao',
            field=models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='estoques', to='foodtrack.localarmazenamento'),
        ),
        migrations.RemoveField(
            model_name='alimento',
            name='categoria_texto',
        ),
        migrations.RemoveField(
            model_name='estoque',
            name='localizacao_texto',
        ),
    ]
