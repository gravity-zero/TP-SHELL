# Une petite Debian avec un serveur SSH et un compte "eleve" (sudo sans mot de passe).
# MariaDB n'est volontairement pas installé : c'est un des exercices.
FROM debian:12-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends openssh-server sudo nano less procps ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /run/sshd \
    && useradd --create-home --shell /bin/bash eleve \
    && echo 'eleve:eleve' | chpasswd \
    && echo 'eleve ALL=(ALL) NOPASSWD:ALL' > /etc/sudoers.d/eleve \
    && chmod 440 /etc/sudoers.d/eleve

EXPOSE 22
CMD ["/usr/sbin/sshd", "-D", "-e"]
