set -euo pipefail

DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-3306}"
DB_USER="${DB_USER:-root}"
DB_PASS="${DB_PASS:-123456}"
SCHEMA="${SCHEMA:-cast_step1}"
TABLES="cast_accident_loss_events cast_hazards cast_violated_system_safety_constraints cast_timeline_events cast_physical_loss_analyses"

export MYSQL_PWD="$DB_PASS"
MYSQL=(mysql_clean)

mysql_clean() {
    mysql -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER" --batch --skip-column-names "$@" | tr -d '\r'
}

table_list=$(printf "'%s'," $TABLES)
table_list="${table_list%,}"

# Colunas code que ainda aceitam NULL (tabelas que ainda nao existem sao ignoradas)
columns=$("${MYSQL[@]}" -e "
    SELECT table_name, column_type
    FROM information_schema.columns
    WHERE table_schema = '$SCHEMA' AND column_name = 'code' AND is_nullable = 'YES'
      AND table_name IN ($table_list)
    ORDER BY table_name;")

if [ -z "$columns" ]; then
    echo "Todas as colunas code de $SCHEMA ja sao NOT NULL. Nada a fazer."
    exit 0
fi

# 1) Nao altera nada se existir code vazio: o usuario precisa preencher antes pela tela
empty=""
while read -r table column_type; do
    count=$("${MYSQL[@]}" -e "SELECT COUNT(*) FROM \`$SCHEMA\`.\`$table\` WHERE code IS NULL OR TRIM(code) = '';")
    [ "$count" != "0" ] && empty+="  $table: $count linha(s)"$'\n'
done <<< "$columns"

if [ -n "$empty" ]; then
    echo "ATENCAO: existem registros sem code. Preencha o code pela tela e rode o script de novo:"
    printf "%s" "$empty"
    exit 1
fi

# 2) Backup antes de qualquer alteracao
backup="backup-code-not-null-$(date +%Y%m%d-%H%M%S).sql"
mysqldump -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER" --single-transaction --databases "$SCHEMA" > "$backup"
echo "Backup salvo em: $(pwd)/$backup"

# 3) Mantem o tipo atual da coluna e so adiciona NOT NULL
sql=""
while read -r table column_type; do
    echo "  $SCHEMA.$table.code -> $column_type NOT NULL"
    sql+="ALTER TABLE \`$SCHEMA\`.\`$table\` MODIFY \`code\` $column_type NOT NULL;"$'\n'
done <<< "$columns"

"${MYSQL[@]}" -e "$sql"

remaining=$("${MYSQL[@]}" -e "
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = '$SCHEMA' AND column_name = 'code' AND is_nullable = 'YES'
      AND table_name IN ($table_list);")
echo "Concluido. Colunas code que ainda aceitam NULL: $remaining"
