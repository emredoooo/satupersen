package id.satupersen.app;

import android.accounts.Account;
import android.accounts.AccountManager;
import android.app.Activity;
import android.app.PendingIntent;
import android.content.Intent;

import androidx.activity.result.ActivityResult;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.AccountPicker;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.Scope;

import java.util.Arrays;
import java.util.Collections;

@CapacitorPlugin(name = "GoogleDriveAuth")
public class GoogleDriveAuthPlugin extends Plugin {
    private static final String DRIVE_APPDATA_SCOPE = "https://www.googleapis.com/auth/drive.appdata";
    private static final String EMAIL_SCOPE = "https://www.googleapis.com/auth/userinfo.email";

    private ActivityResultLauncher<IntentSenderRequest> authResolutionLauncher;
    private PluginCall pendingCall;
    private String pendingEmail;

    @Override
    public void load() {
        authResolutionLauncher = getActivity().registerForActivityResult(
            new ActivityResultContracts.StartIntentSenderForResult(),
            result -> {
                PluginCall call = pendingCall;
                String email = pendingEmail;
                pendingCall = null;
                if (call == null) {
                    return;
                }
                if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
                    call.reject("Izin akses Google Drive dibatalkan.");
                    return;
                }
                try {
                    AuthorizationResult authResult = Identity
                        .getAuthorizationClient(getActivity())
                        .getAuthorizationResultFromIntent(result.getData());
                    String accessToken = authResult.getAccessToken();
                    if (accessToken == null || accessToken.isEmpty()) {
                        call.reject("Token akses Google Drive kosong.");
                        return;
                    }
                    JSObject ret = new JSObject();
                    ret.put("accessToken", accessToken);
                    if (email != null) {
                        ret.put("email", email);
                    }
                    call.resolve(ret);
                } catch (ApiException e) {
                    call.reject(formatAuthError(e));
                }
            }
        );
    }

    @PluginMethod
    public void signIn(PluginCall call) {
        pendingCall = call;
        pendingEmail = null;
        Intent intent = AccountPicker.newChooseAccountIntent(
            new AccountPicker.AccountChooserOptions.Builder()
                .setAllowableAccountsTypes(Collections.singletonList("com.google"))
                .setAlwaysShowAccountPicker(true)
                .build()
        );
        startActivityForResult(call, intent, "onAccountPicked");
    }

    @PluginMethod
    public void getTokenSilent(PluginCall call) {
        String email = call.getString("email");
        boolean allowPrompt = Boolean.TRUE.equals(call.getBoolean("allowPrompt", false));
        if (email == null || email.trim().isEmpty()) {
            call.reject("Email akun Google tersimpan kosong.");
            return;
        }
        authorizeAccount(call, email.trim(), allowPrompt);
    }

    @ActivityCallback
    private void onAccountPicked(PluginCall call, ActivityResult result) {
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            pendingCall = null;
            call.reject("Pemilihan akun Google dibatalkan.");
            return;
        }
        String email = result.getData().getStringExtra(AccountManager.KEY_ACCOUNT_NAME);
        if (email == null || email.isEmpty()) {
            pendingCall = null;
            call.reject("Email akun Google tidak ditemukan.");
            return;
        }
        authorizeAccount(call, email, true);
    }

    private void authorizeAccount(PluginCall call, String email, boolean allowResolution) {
        pendingCall = call;
        pendingEmail = email;

        AuthorizationRequest request = AuthorizationRequest.builder()
            .setRequestedScopes(Arrays.asList(
                new Scope(DRIVE_APPDATA_SCOPE),
                new Scope(EMAIL_SCOPE)
            ))
            .setAccount(new Account(email, "com.google"))
            .build();

        Identity.getAuthorizationClient(getActivity())
            .authorize(request)
            .addOnSuccessListener(getActivity(), authResult -> {
                if (authResult.hasResolution()) {
                    if (!allowResolution) {
                        pendingCall = null;
                        call.reject("Perlu konfirmasi izin manual.");
                        return;
                    }
                    PendingIntent pendingIntent = authResult.getPendingIntent();
                    if (pendingIntent != null) {
                        try {
                            IntentSenderRequest senderRequest = new IntentSenderRequest.Builder(
                                pendingIntent.getIntentSender()
                            ).build();
                            authResolutionLauncher.launch(senderRequest);
                        } catch (Exception e) {
                            pendingCall = null;
                            call.reject("Gagal membuka layar izin Google: " + e.getMessage());
                        }
                    } else {
                        pendingCall = null;
                        call.reject("Layar izin Google tidak tersedia.");
                    }
                } else {
                    String accessToken = authResult.getAccessToken();
                    pendingCall = null;
                    if (accessToken == null || accessToken.isEmpty()) {
                        call.reject("Token akses Google Drive kosong.");
                        return;
                    }
                    JSObject ret = new JSObject();
                    ret.put("accessToken", accessToken);
                    ret.put("email", email);
                    call.resolve(ret);
                }
            })
            .addOnFailureListener(getActivity(), e -> {
                pendingCall = null;
                if (e instanceof ApiException) {
                    call.reject(formatAuthError((ApiException) e));
                } else {
                    call.reject("Otorisasi Google gagal: " + e.getMessage());
                }
            });
    }

    @PluginMethod
    public void clearToken(PluginCall call) {
        pendingCall = null;
        pendingEmail = null;
        call.resolve();
    }

    private String formatAuthError(ApiException e) {
        int code = e.getStatusCode();
        if (code == 10 || code == 28444) {
            return "Android OAuth Client ID belum cocok (kode " + code + "). Pastikan Package name id.satupersen.app & SHA-1 debug.keystore sudah terdaftar di Google Cloud Console.";
        }
        return "Otorisasi Google gagal (kode " + code + "): " + e.getMessage();
    }
}
