import { describe, expect, it } from "vite-plus/test";

import { parseWslUncPath, resolveWslProjectSelection } from "./wslPaths";

describe("parseWslUncPath", () => {
  it("parses wsl.localhost UNC paths into distro and POSIX path", () => {
    expect(parseWslUncPath("\\\\wsl.localhost\\Ubuntu-22.04\\home\\josh\\repo")).toEqual({
      distro: "Ubuntu-22.04",
      linuxPath: "/home/josh/repo",
    });
    expect(parseWslUncPath("\\\\wsl$\\Debian Dev\\tmp\\demo")).toEqual({
      distro: "Debian Dev",
      linuxPath: "/tmp/demo",
    });
  });

  it("keeps trailing whitespace that is part of the picked folder's name", () => {
    expect(parseWslUncPath("\\\\wsl.localhost\\Ubuntu\\home\\me\\demo ")?.linuxPath).toBe(
      "/home/me/demo ",
    );
  });
});

describe("resolveWslProjectSelection", () => {
  it("routes a UNC path to the matching WSL backend", () => {
    expect(
      resolveWslProjectSelection("\\\\wsl.localhost\\Ubuntu\\home\\theo\\repo", [
        { environmentId: "env-debian", backendId: "wsl:Debian", runningDistro: "Debian" },
        { environmentId: "env-ubuntu", backendId: "wsl:Ubuntu", runningDistro: "Ubuntu" },
      ]),
    ).toEqual({
      distro: "Ubuntu",
      environmentId: "env-ubuntu",
      linuxPath: "/home/theo/repo",
    });
  });

  it("routes a default backend only to the distro used by its running process", () => {
    const candidates = [
      { environmentId: "env-wsl", backendId: "wsl:default", runningDistro: "Debian" },
    ];

    expect(
      resolveWslProjectSelection("\\\\wsl.localhost\\Debian\\home\\theo\\repo", candidates),
    ).toEqual({
      distro: "Debian",
      environmentId: "env-wsl",
      linuxPath: "/home/theo/repo",
    });
    expect(
      resolveWslProjectSelection("\\\\wsl.localhost\\Ubuntu\\home\\theo\\repo", candidates),
    ).toBeNull();
  });

  it("only routes to a running local distro, including a WSL-only primary", () => {
    const unc = "\\\\wsl.localhost\\Ubuntu\\home\\me\\repo";
    const inactive = { environmentId: "stopped", backendId: "wsl:Ubuntu", runningDistro: null };
    const remote = { environmentId: "remote", backendId: "ssh:Ubuntu", runningDistro: "Ubuntu" };
    expect(resolveWslProjectSelection(unc, [inactive, remote])).toBeNull();
    expect(
      resolveWslProjectSelection(unc, [
        inactive,
        remote,
        { environmentId: "linux", backendId: "primary", runningDistro: "ubuntu" },
      ]),
    ).toEqual({ environmentId: "linux", distro: "Ubuntu", linuxPath: "/home/me/repo" });
  });
});
