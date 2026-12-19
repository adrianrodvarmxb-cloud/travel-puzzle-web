#!/usr/bin/env bash
# Instala el runner propio de GitHub Actions para travel-puzzle-web en un VPS propio (Ubuntu 24.04).
# Uso (como root, en la consola del VPS):  bash instalar-runner.sh CODIGO [INSTANCIAS]
#   INSTANCIAS = cuántos trabajos a la vez (por omisión, la mitad de los núcleos: Quasar 2, Magnetar 4).
#   Medición 17-19 dic: ~3,300 min/día de trabajo; una sola instancia no alcanza (REQ-11672).
#   CODIGO = el «registration token» que da GitHub en
#   https://github.com/adrianrodvarmxb-cloud/travel-puzzle-web/settings/actions/runners/new  (dura 1 hora).
# IMPORTANTE: correrlo solo cuando el repo YA sea privado (en un repo público, un PR de un extraño podría usar este servidor).
# El código no se guarda en ningún archivo ni se imprime. Solo registra este servidor como runner del repo.
set -euo pipefail

CODIGO="${1:?Falta el código de registro de GitHub}"
INSTANCIAS="${2:-$(( $(nproc) / 2 ))}"
[ "${INSTANCIAS}" -ge 1 ] || INSTANCIAS=1
REPO_URL="https://github.com/adrianrodvarmxb-cloud/travel-puzzle-web"
USUARIO="runner"
DIR="/home/${USUARIO}/actions-runner"

echo "1/7 Actualizando el sistema y activando actualizaciones de seguridad automáticas"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get upgrade -y
apt-get install -y unattended-upgrades fail2ban ufw curl git jq unzip zip gzip openssl ca-certificates build-essential python3
dpkg-reconfigure -f noninteractive unattended-upgrades

echo "2/7 Cortafuegos: solo SSH de entrada (el runner solo sale a GitHub y a Cloudflare)"
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw --force enable

echo "3/7 Memoria de intercambio de 4 GB (el build del sitio usa mucha RAM)"
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "4/7 Node 22, GitHub CLI y dependencias de Chromium para la prueba de humo"
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt-get install -y nodejs
mkdir -p -m 755 /etc/apt/keyrings
curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg -o /etc/apt/keyrings/githubcli-archive-keyring.gpg
chmod go+r /etc/apt/keyrings/githubcli-archive-keyring.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" > /etc/apt/sources.list.d/github-cli.list
apt-get update -y && apt-get install -y gh
npx -y playwright@1.63.0 install-deps chromium

echo "5/7 Usuario sin permisos de administrador para el runner"
id "${USUARIO}" >/dev/null 2>&1 || useradd -m -s /bin/bash "${USUARIO}"

echo "6/7 Descargando el runner oficial de GitHub y comprobando su huella"
VER=$(curl -fsSL https://api.github.com/repos/actions/runner/releases/latest | jq -r .tag_name | sed 's/^v//')
ARCHIVO="actions-runner-linux-x64-${VER}.tar.gz"
sudo -u "${USUARIO}" mkdir -p "${DIR}"
cd "${DIR}"
sudo -u "${USUARIO}" curl -fsSLo "${ARCHIVO}" "https://github.com/actions/runner/releases/download/v${VER}/${ARCHIVO}"
HUELLA=$(curl -fsSL https://api.github.com/repos/actions/runner/releases/latest | jq -r ".assets[] | select(.name==\"${ARCHIVO}\") | .digest" | sed 's/^sha256://')
echo "${HUELLA}  ${ARCHIVO}" | sha256sum -c -

echo "7/7 Registrando ${INSTANCIAS} instancia(s) en el repo, cada una como servicio"
# El mismo código de registro sirve para todas las instancias mientras no venza (1 hora).
for i in $(seq 1 "${INSTANCIAS}"); do
  D="${DIR}/r${i}"
  sudo -u "${USUARIO}" mkdir -p "${D}"
  sudo -u "${USUARIO}" tar xzf "${DIR}/${ARCHIVO}" -C "${D}"
  cd "${D}"
  [ "${i}" -eq 1 ] && ./bin/installdependencies.sh
  sudo -u "${USUARIO}" ./config.sh --unattended --replace --url "${REPO_URL}" --token "${CODIGO}" \
    --name "runner-${i}" --labels tp-propio --work _work
  ./svc.sh install "${USUARIO}"
  ./svc.sh start
done
unset CODIGO
echo "Listo. En GitHub (Settings > Actions > Runners) deben verse runner-1 … runner-${INSTANCIAS} en verde (Idle)."
echo "Después: Settings > Secrets and variables > Actions > Variables: RUNNER = tp-propio (borrarla = volver a GitHub)."
