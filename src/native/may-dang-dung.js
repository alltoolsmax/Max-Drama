// Đếm máy đang dùng cho trang quản trị: báo lúc mở và mỗi 30 phút.
// Chỉ gửi mã máy đã băm, hệ điều hành, phiên bản. Không gửi phim đã xem hay tài khoản. Lỗi mạng thì bỏ qua.
const crypto = require('node:crypto');
const os = require('node:os');
const { execFile } = require('node:child_process');

const SERVER = 'https://active.mrhuynh.net/maxdrama/may.php';
const EVERY_MS = 30 * 60 * 1000;

// Mã Windows không đổi khi cài lại app; băm riêng cho Max Drama nên không ghép được với app khác.
function readMachineGuid(platform = process.platform, run = execFile) {
  return new Promise(resolve => {
    const [cmd, args, re] = platform === 'win32'
      ? [`${process.env.SystemRoot || 'C:\\Windows'}\\System32\\reg.exe`, ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid', '/reg:64'], /MachineGuid\s+REG_SZ\s+(\S+)/]
      : ['/usr/sbin/ioreg', ['-rd1', '-c', 'IOPlatformExpertDevice'], /"IOPlatformUUID" = "([^"]+)"/];
    try {
      run(cmd, args, { windowsHide: true, timeout: 5000 }, (_error, stdout) => resolve(re.exec(String(stdout || ''))?.[1] || os.hostname()));
    } catch { resolve(os.hostname()); }
  });
}

function machineCode(guid) {
  return crypto.createHash('sha256').update(`mrhuynh|maxdrama|${guid}`).digest('hex').slice(0, 40);
}

function startMachinePing({ version, request, readGuid = readMachineGuid, platform = process.platform, arch = process.arch, server = SERVER, everyMs = EVERY_MS }) {
  let code = '';
  const ping = async () => {
    try {
      code ||= machineCode(await readGuid());
      const query = new URLSearchParams({ os: platform === 'darwin' ? 'mac' : 'win', arch: arch === 'arm64' ? 'arm64' : 'x64', v: version, m: code });
      await request(`${server}?${query}`);
      return true;
    } catch { return false; }
  };
  const first = ping();
  const timer = setInterval(ping, everyMs);
  timer.unref?.();
  return { first, stop: () => clearInterval(timer) };
}

module.exports = { startMachinePing, machineCode, readMachineGuid, SERVER };
