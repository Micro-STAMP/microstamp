package microstamp.cast.step4.configuration;

import jakarta.persistence.EntityManagerFactory;
import org.flywaydb.core.Flyway;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Configuration;

import javax.sql.DataSource;

/**
 * Same approach as the STPA services: Flyway runs the seed scripts in db/migration.
 * Receiving the EntityManagerFactory makes Hibernate create the tables (ddl-auto) before the scripts run.
 */
@Configuration
public class FlywayConfig {

    @Autowired
    public void flywayConfiguration(DataSource dataSource, EntityManagerFactory entityManagerFactory) {
        Flyway.configure().baselineOnMigrate(true).dataSource(dataSource).load().migrate();
    }
}
