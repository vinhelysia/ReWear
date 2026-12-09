from django.db import migrations


def add_uniforms(apps, schema_editor):
    Uniform = apps.get_model("pilot", "Uniform")
    for name, style in [("Áo thể dục", "sport"), ("Áo sơ mi trắng", "shirt"), ("Quần thể dục", "pants")]:
        for size in (130, 140, 150):
            Uniform.objects.get_or_create(name=name, size=size, defaults={"style": style})


class Migration(migrations.Migration):
    dependencies = [("pilot", "0002_intake")]
    operations = [migrations.RunPython(add_uniforms, migrations.RunPython.noop)]
