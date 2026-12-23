"""Прибирає закладки з застосунку, але не чіпає збережені записи.

Таблиця api_bookmark лишається в БД. Зовнішній ключ на світ знімаємо, інакше
PostgreSQL не дав би видалити світ, у якому колись були закладки.
"""
import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ('api', '0037_remove_ocean_theme_default_pale_garden'),
    ]

    operations = [
        migrations.AlterField(
            model_name='bookmark',
            name='world',
            field=models.ForeignKey(
                db_constraint=False,
                on_delete=django.db.models.deletion.DO_NOTHING,
                related_name='bookmarks',
                to='api.world',
            ),
        ),
        migrations.SeparateDatabaseAndState(
            state_operations=[migrations.DeleteModel(name='Bookmark')],
            database_operations=[],
        ),
    ]
