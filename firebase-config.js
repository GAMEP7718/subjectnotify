// ============================================================
// サービス全体のDB設定
// このサービスは、運営者が用意した「1つの」Firebaseプロジェクトを
// 全ユーザ共通のデータベースとして使います。
// エンドユーザ（利用者）が自分のFirebaseを接続したり、
// この設定を入力したりすることはありません。利用者向けの画面にも出ません。
// 運営者がデプロイ前に1回だけ、サービス用プロジェクトの値をここに設定します。
// ============================================================
const firebaseConfig = {
  apiKey: "AIzaSyAgC2v5EwM6aR3RJ7tqdrUM8lrv_j8Lj9Y",
  authDomain: "subjectnotify.firebaseapp.com",
  projectId: "subjectnotify",
  storageBucket: "subjectnotify.firebasestorage.app",
  messagingSenderId: "698777701763",
  appId: "1:698777701763:web:e0d2d1dc3093c7fcbdbab6",
  measurementId: "G-W89Z6JSQMF"
};
// 運営者のセットアップ手順:
// 1. https://console.firebase.google.com で「サービス用」のプロジェクトを作成
// 2. Authentication > Sign-in method > 「匿名」を有効化 (利用者はメール登録なし)
// 3. Firestore Database を作成 (コレクション users / timetables は自動作成)
// 4. そのプロジェクトの Web アプリ config を上に貼る (設定は全ユーザ共通で1つだけ)
// 未設定の場合は自動でデモモード (localStorage) で動作します (公開時は必ず設定すること)
// Firestore ルール例 (ユーザ名ドキュメント単位):
// match /users/{username} { allow read, write: if request.auth!= null;}
// match /timetables/{username} { allow read, write: if request.auth!= null;}
// ※ 公開サービスでは、他人のユーザ名での書き込みを防ぐルールの強化を検討してください
