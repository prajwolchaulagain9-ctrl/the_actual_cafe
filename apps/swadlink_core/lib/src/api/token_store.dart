import 'dart:async';

/// Persistence for the access/refresh token pair and the active branch.
///
/// Abstract because the real implementation differs per platform and pulls in
/// Flutter: the apps back this with `flutter_secure_storage` (Keychain on
/// iOS/macOS, DPAPI-backed on Windows, Keystore on Android). Keeping the
/// interface here lets the whole auth flow be unit-tested with
/// [InMemoryTokenStore] and no Flutter SDK.
///
/// Never persist tokens in plain SharedPreferences: a staff token grants access
/// to a cafe's live order stream and its customer CRM.
abstract class TokenStore {
  Future<String?> readAccessToken();
  Future<String?> readRefreshToken();
  Future<void> writeTokens({required String accessToken, required String refreshToken});
  Future<void> clear();

  /// The branch a brand-level user is currently acting on, sent as
  /// `X-Branch-Id`. Null means "my own cafe".
  Future<String?> readActiveBranchId();
  Future<void> writeActiveBranchId(String? branchId);
}

/// A non-persistent [TokenStore] for tests and for the desktop app's
/// "don't remember me" mode.
class InMemoryTokenStore implements TokenStore {
  String? _access;
  String? _refresh;
  String? _branch;

  @override
  Future<String?> readAccessToken() async => _access;

  @override
  Future<String?> readRefreshToken() async => _refresh;

  @override
  Future<void> writeTokens({
    required String accessToken,
    required String refreshToken,
  }) async {
    _access = accessToken;
    _refresh = refreshToken;
  }

  @override
  Future<void> clear() async {
    _access = null;
    _refresh = null;
    // Deliberately keeps the branch selection: logging out and back in on a
    // shared till should not silently move the user to a different cafe.
  }

  @override
  Future<String?> readActiveBranchId() async => _branch;

  @override
  Future<void> writeActiveBranchId(String? branchId) async {
    _branch = branchId;
  }
}
