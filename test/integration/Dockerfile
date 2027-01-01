FROM alpine:3.23 AS core
WORKDIR /opt
ARG VERSION=3.98.1-01
ARG CENTRAL=https://repo.maven.apache.org/maven2/org/sonatype/nexus
RUN wget -qO overlay.zip "${CENTRAL}/common/assemblies/nexus-base-overlay/${VERSION}/nexus-base-overlay-${VERSION}.zip" && \
    wget -qO core.jar "${CENTRAL}/selfhosted/assemblies/nexus-repository-core/${VERSION}/nexus-repository-core-${VERSION}.jar" && \
    echo '0b16c44a931722931d1d0fdb33c9f821b550016cc8cad53fb7a72c4f2ca048bb  overlay.zip' | sha256sum -c - && \
    echo '219571e64858890add7d9830a7b2c84e0971e37e88f3c95223f5ca96bdb7b502  core.jar' | sha256sum -c - && \
    unzip -q overlay.zip && mv nexus-base-overlay-${VERSION} nexus && mv core.jar nexus/bin/core.jar

FROM eclipse-temurin:25-jre-alpine
WORKDIR /opt/nexus
COPY --from=core --chown=10001:10001 /opt/nexus/ ./
COPY --from=core --chown=10001:10001 /opt/sonatype-work/ /opt/sonatype-work/
USER 10001:10001
ENTRYPOINT ["java", "-Xms128m", "-Xmx512m", "-XX:MaxDirectMemorySize=256m", "-jar", "bin/core.jar"]
