package app.platify.mobile;

import java.net.URI;
import java.util.Locale;
import java.util.regex.Pattern;

/** Endereço do PC com o Platin.aí. HTTPS em qualquer lugar; HTTP só no Wi-Fi de casa. */
final class Address {
  private static final Pattern HOME =
      Pattern.compile("localhost|127\\.0\\.0\\.1|10\\.\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}|192\\.168\\.\\d{1,3}\\.\\d{1,3}|172\\.(1[6-9]|2\\d|3[01])\\.\\d{1,3}\\.\\d{1,3}");
  private static final Pattern NAME = Pattern.compile("[a-z0-9]([a-z0-9-]*[a-z0-9])?(\\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+|localhost");

  private Address() {}

  /** Devolve a origem (esquema, host e porta) ou null quando não serve. Aceita só o número do IP. */
  static String clean(String typed) {
    String text = typed == null ? "" : typed.trim();
    if (text.isEmpty()) return null;
    boolean bare = !text.contains("://");
    try {
      URI uri = new URI(bare ? "http://" + text : text);
      if (uri.getHost() == null || uri.getUserInfo() != null) return null;
      String host = uri.getHost().toLowerCase(Locale.ROOT);
      if (!NAME.matcher(host).matches()) return null;
      boolean home = HOME.matcher(host).matches();
      String scheme = bare ? (home ? "http" : "https") : uri.getScheme().toLowerCase(Locale.ROOT);
      if (!scheme.equals("https") && !(scheme.equals("http") && home)) return null;
      int port = uri.getPort();
      // O programa do PC atende os celulares sempre nesta porta.
      if (bare && home && port < 0) port = 47616;
      boolean usual = port < 0 || port == (scheme.equals("https") ? 443 : 80);
      return scheme + "://" + host + (usual ? "" : ":" + port);
    } catch (Exception e) {
      return null;
    }
  }

  static String origin(String url) {
    try {
      URI uri = new URI(url);
      if (uri.getHost() == null || uri.getScheme() == null || uri.getUserInfo() != null) return null;
      String scheme = uri.getScheme().toLowerCase(Locale.ROOT);
      int port = uri.getPort();
      boolean usual = port < 0 || port == (scheme.equals("https") ? 443 : 80);
      return scheme + "://" + uri.getHost().toLowerCase(Locale.ROOT) + (usual ? "" : ":" + port);
    } catch (Exception e) {
      return null;
    }
  }

  static boolean steam(String url) {
    String origin = origin(url);
    if (origin == null || !origin.startsWith("https://") || origin.indexOf(':', 8) >= 0) return false;
    String host = origin.substring(8);
    return host.equals("steamcommunity.com") || host.equals("steampowered.com") || host.endsWith(".steampowered.com");
  }
}
