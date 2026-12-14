from django.db import migrations, models
from django.db.migrations.exceptions import IrreversibleError


SIZES = ("S", "M", "L", "XL")


def add_label_sizes(apps, schema_editor):
    # Old sizes are not a conversion chart. Keep their IDs, stock and tickets
    # intact and start each new label with zero items.
    uniforms = apps.get_model("pilot", "Uniform").objects.using(schema_editor.connection.alias)
    styles = uniforms.order_by().values_list("name", "style").distinct()
    for name, style in list(styles):
        for size in SIZES:
            uniforms.get_or_create(name=name, size=size, defaults={"style": style})


def remove_unused_labels(apps, schema_editor):
    uniforms = apps.get_model("pilot", "Uniform").objects.using(schema_editor.connection.alias)
    labels = uniforms.filter(size__in=SIZES)
    if labels.exclude(received=0).exists():
        raise IrreversibleError("Letter sizes already have recorded stock. Keep the label-size schema.")
    # PROTECT also prevents dropping a label with any intake or ticket attached.
    labels.delete()
    # Flush deferred FK checks before PostgreSQL changes the column back to an integer.
    schema_editor.connection.check_constraints()


class Migration(migrations.Migration):
    dependencies = [("pilot", "0007_optional_legacy_profile_role")]
    operations = [
        migrations.AlterField(
            model_name="uniform",
            name="size",
            field=models.CharField("Cỡ trên nhãn", max_length=10, choices=[(s, s) for s in SIZES]),
        ),
        migrations.RunPython(add_label_sizes, remove_unused_labels),
    ]
