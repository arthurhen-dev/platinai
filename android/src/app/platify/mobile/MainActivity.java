package app.platify.mobile;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.URLUtil;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

/** Mostra no celular o Platin.ai que está aberto no PC, pelo Wi-Fi de casa. Os dados ficam no PC. */
public class MainActivity extends Activity {
  private static final int INK = Color.rgb(245, 247, 250);
  private static final int INK2 = Color.rgb(169, 176, 191);
  private static final int LILAC = Color.rgb(235, 227, 255);
  private static final int ROSE = Color.rgb(255, 125, 141);

  private SharedPreferences store;
  private String server;
  private WebView web;
  private TextView hostBar;
  private View connect;
  private EditText field;
  private TextView message;
  /** Entre tocar em ligar a Steam e voltar ao Platin.ai, as páginas de login da Steam abrem aqui dentro. */
  private boolean steamLogin;
  private boolean failed;
  private boolean loaded;
  /** O sistema demora minutos para desistir de um IP que não existe; aqui a espera é curta. */
  private final Runnable giveUp = new Runnable() {
    @Override
    public void run() {
      web.stopLoading();
      failed = true;
      showConnect(notFound());
    }
  };

  @Override
  protected void onCreate(Bundle saved) {
    super.onCreate(saved);
    store = getSharedPreferences("platify", Context.MODE_PRIVATE);
    server = Address.clean(store.getString("server", null));

    FrameLayout root = new FrameLayout(this);
    LinearLayout page = new LinearLayout(this);
    page.setOrientation(LinearLayout.VERTICAL);
    hostBar = text("", 14, INK, false);
    hostBar.setPadding(dp(16), dp(10), dp(16), dp(10));
    hostBar.setBackgroundColor(Color.rgb(22, 24, 31));
    hostBar.setVisibility(View.GONE);
    page.addView(hostBar, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
    web = buildWeb();
    page.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
    connect = buildConnect();
    root.addView(page);
    root.addView(connect);
    setContentView(root);

    if (server == null) showConnect(null);
    else if (saved == null || web.restoreState(saved) == null) open();
    else {
      loaded = true;
      connect.setVisibility(View.GONE);
    }
  }

  private WebView buildWeb() {
    WebView view = new WebView(this);
    view.setBackgroundColor(Color.rgb(21, 15, 36));
    WebSettings s = view.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    CookieManager.getInstance().setAcceptCookie(true);
    CookieManager.getInstance().setAcceptThirdPartyCookies(view, false);
    view.setWebViewClient(new Pages());
    view.setDownloadListener(new DownloadListener() {
      @Override
      public void onDownloadStart(String url, String agent, String disposition, String type, long size) {
        download(url, disposition, type);
      }
    });
    return view;
  }

  private class Pages extends WebViewClient {
    @Override
    @SuppressWarnings("deprecation")
    public boolean shouldOverrideUrlLoading(WebView view, String url) {
      if (server.equals(Address.origin(url))) {
        if ("/api/auth/steam".equals(Uri.parse(url).getPath())) steamLogin = true;
        return false;
      }
      if (steamLogin && Address.steam(url)) return false;
      openOutside(url);
      return true;
    }

    @Override
    public void onPageStarted(WebView view, String url, Bitmap icon) {
      failed = false;
      boolean mine = server.equals(Address.origin(url));
      if (mine && !"/api/auth/steam".equals(Uri.parse(url).getPath())) steamLogin = false;
      // Fora do Platin.ai, o endereço fica à vista: é nele que a pessoa digita a senha da Steam.
      hostBar.setText(mine ? "" : "Você está em " + Uri.parse(url).getHost());
      hostBar.setVisibility(mine ? View.GONE : View.VISIBLE);
    }

    @Override
    public void onPageFinished(WebView view, String url) {
      if (failed || !server.equals(Address.origin(url))) return;
      web.removeCallbacks(giveUp);
      if (!loaded) web.clearHistory();
      loaded = true;
      connect.setVisibility(View.GONE);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onReceivedError(WebView view, int code, String description, String url) {
      web.removeCallbacks(giveUp);
      failed = true;
      if (steamLogin && !server.equals(Address.origin(url))) showConnect("A Steam não respondeu. Toque em Abrir para voltar ao Platin.ai.");
      else showConnect(notFound());
    }
  }

  private String notFound() {
    return "Não encontrei o Platin.ai em " + server + ". Confira se o Platin.ai está aberto no PC, com “Usar no celular” ligado, e se os dois estão no mesmo Wi-Fi.";
  }

  private void openOutside(String url) {
    if (!url.startsWith("https://") && !url.startsWith("mailto:")) return;
    try {
      startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE));
    } catch (Exception e) {
      Toast.makeText(this, "Nenhum app para abrir este link.", Toast.LENGTH_SHORT).show();
    }
  }

  private void download(String url, String disposition, String type) {
    if (!server.equals(Address.origin(url))) {
      openOutside(url);
      return;
    }
    try {
      String name = URLUtil.guessFileName(url, disposition, type);
      DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
      String cookies = CookieManager.getInstance().getCookie(url);
      if (cookies != null) request.addRequestHeader("Cookie", cookies);
      request.setTitle(name);
      request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
      if (Build.VERSION.SDK_INT >= 29) request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
      else request.setDestinationInExternalFilesDir(this, Environment.DIRECTORY_DOWNLOADS, name);
      ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(request);
      Toast.makeText(this, "Baixando " + name, Toast.LENGTH_SHORT).show();
    } catch (Exception e) {
      Toast.makeText(this, "Não foi possível baixar o arquivo.", Toast.LENGTH_SHORT).show();
    }
  }

  // ───────────── Tela de endereço ─────────────

  private View buildConnect() {
    LinearLayout box = new LinearLayout(this);
    box.setOrientation(LinearLayout.VERTICAL);
    box.setGravity(Gravity.CENTER_VERTICAL);
    box.setPadding(dp(24), dp(32), dp(24), dp(32));

    ImageView logo = new ImageView(this);
    logo.setImageResource(R.mipmap.ic_launcher);
    logo.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
    box.addView(logo, new LinearLayout.LayoutParams(dp(64), dp(64)));
    box.addView(text("Ligar ao seu PC", 26, INK, true), spaced(20));
    box.addView(text("No PC, abra o Platin.ai, vá em Ajustes, Celular, e ligue “Usar no celular”. Digite aqui o endereço que aparece lá.", 16, INK2, false), spaced(8));

    field = new EditText(this);
    field.setHint("192.168.0.10");
    field.setContentDescription("Endereço do PC");
    field.setSingleLine(true);
    field.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
    field.setImeOptions(EditorInfo.IME_ACTION_GO);
    field.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
    field.setTextColor(INK);
    field.setHintTextColor(Color.rgb(133, 141, 158));
    field.setMinHeight(dp(52));
    field.setOnEditorActionListener(new TextView.OnEditorActionListener() {
      @Override
      public boolean onEditorAction(TextView v, int action, KeyEvent event) {
        submit();
        return true;
      }
    });
    box.addView(field, spaced(24));

    message = text("", 15, ROSE, false);
    message.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
    message.setVisibility(View.GONE);
    box.addView(message, spaced(8));

    Button go = new Button(this);
    go.setText("Abrir");
    go.setAllCaps(false);
    go.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
    go.setTextColor(Color.rgb(42, 26, 74));
    go.setBackgroundTintList(android.content.res.ColorStateList.valueOf(LILAC));
    go.setMinHeight(dp(56));
    go.setOnClickListener(new View.OnClickListener() {
      @Override
      public void onClick(View v) {
        submit();
      }
    });
    box.addView(go, spaced(16));

    ScrollView scroll = new ScrollView(this);
    scroll.setBackgroundColor(Color.rgb(21, 15, 36));
    scroll.setFillViewport(true);
    scroll.setClickable(true);
    scroll.addView(box);
    return scroll;
  }

  private void submit() {
    String address = Address.clean(field.getText().toString());
    if (address == null) {
      showMessage("Esse endereço não serve. Copie igual ao que aparece no PC, como 192.168.0.10:47616.");
      return;
    }
    server = address;
    store.edit().putString("server", address).apply();
    ((InputMethodManager) getSystemService(INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(field.getWindowToken(), 0);
    field.clearFocus();
    open();
  }

  private void open() {
    steamLogin = false;
    failed = false;
    loaded = false;
    showMessage("Procurando o Platin.ai em " + server);
    message.setTextColor(INK2);
    web.removeCallbacks(giveUp);
    web.postDelayed(giveUp, 20000);
    web.loadUrl(server + "/painel");
  }

  private void showConnect(String error) {
    if (server != null) field.setText(server);
    showMessage(error);
    connect.setVisibility(View.VISIBLE);
  }

  private void showMessage(String error) {
    message.setTextColor(ROSE);
    message.setText(error == null ? "" : error);
    message.setVisibility(error == null ? View.GONE : View.VISIBLE);
  }

  // ───────────── Sistema ─────────────

  @Override
  @SuppressWarnings("deprecation")
  public void onBackPressed() {
    if (connect.getVisibility() == View.VISIBLE) {
      if (loaded && !failed) connect.setVisibility(View.GONE);
      else super.onBackPressed();
    } else if (web.canGoBack()) {
      web.goBack();
    } else {
      new AlertDialog.Builder(this)
          .setMessage("Sair do Platin.ai?")
          .setPositiveButton("Sair", new DialogInterface.OnClickListener() {
            @Override
            public void onClick(DialogInterface d, int which) {
              finish();
            }
          })
          .setNeutralButton("Trocar endereço", new DialogInterface.OnClickListener() {
            @Override
            public void onClick(DialogInterface d, int which) {
              showConnect(null);
            }
          })
          .setNegativeButton("Ficar", null)
          .show();
    }
  }

  @Override
  protected void onPause() {
    super.onPause();
    web.onPause();
    CookieManager.getInstance().flush();
  }

  @Override
  protected void onResume() {
    super.onResume();
    web.onResume();
  }

  @Override
  protected void onSaveInstanceState(Bundle out) {
    super.onSaveInstanceState(out);
    web.saveState(out);
  }

  @Override
  protected void onDestroy() {
    web.removeCallbacks(giveUp);
    ((ViewGroup) web.getParent()).removeView(web);
    web.destroy();
    super.onDestroy();
  }

  private int dp(int n) {
    return Math.round(n * getResources().getDisplayMetrics().density);
  }

  private TextView text(String value, int sp, int color, boolean bold) {
    TextView v = new TextView(this);
    v.setText(value);
    v.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
    v.setTextColor(color);
    if (bold) v.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
    return v;
  }

  private LinearLayout.LayoutParams spaced(int top) {
    LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    p.topMargin = dp(top);
    return p;
  }
}
