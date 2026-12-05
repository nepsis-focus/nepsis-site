FROM maven:3.9.9-eclipse-temurin-17 AS build
WORKDIR /app

# Render checks out the pinned vendor/unistudents-api Git submodule.
COPY vendor/unistudents-api/ /app/

# Replace the upstream telemetry logger and broad CORS configuration.
COPY services/unistudents-api/Logger.java /app/src/main/java/com/unistudents/api/common/Logger.java
COPY services/unistudents-api/RestConfig.java /app/src/main/java/com/unistudents/api/components/RestConfig.java
COPY services/unistudents-api/ProxySecretFilter.java /app/src/main/java/com/unistudents/api/components/ProxySecretFilter.java
COPY services/unistudents-api/HealthController.java /app/src/main/java/com/unistudents/api/controllers/HealthController.java

# Avoid printing exception traces that could contain student-specific request data.
RUN sed -i '/^[[:space:]]*th\.printStackTrace();/d; /^[[:space:]]*e\.printStackTrace();/d' \
    /app/src/main/java/com/unistudents/api/services/StudentServiceService.java

RUN mvn -B clean package -DskipTests

FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /app/target/*.jar /app/app.jar
EXPOSE 8080
ENTRYPOINT ["sh", "-c", "java -Dserver.port=${PORT:-8080} -jar /app/app.jar"]
