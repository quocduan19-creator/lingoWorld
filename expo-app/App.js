import React, { useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Platform, SafeAreaView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { WebView } from 'react-native-webview';

// Hosted by GitHub Pages (see .github/workflows/pages.yml in the repo root).
const APP_URL = 'https://quocduan19-creator.github.io/lingoWorld/';

export default function App() {
  const ref = useRef(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);

  React.useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { ref.current?.goBack(); return true; });
    return () => sub.remove();
  }, []);

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor="#F6F4FF" />
      {failed ? (
        <View style={styles.center}>
          <Text style={styles.title}>Cannot load LingoWorld</Text>
          <Text style={styles.msg}>Check your internet connection and that GitHub Pages is enabled for the repo.</Text>
          <TouchableOpacity style={styles.btn} onPress={() => { setFailed(false); setLoading(true); }}><Text style={styles.btnText}>Try again</Text></TouchableOpacity>
        </View>
      ) : (
        <WebView
          ref={ref}
          source={{ uri: APP_URL }}
          style={styles.web}
          javaScriptEnabled
          domStorageEnabled
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          onLoadEnd={() => setLoading(false)}
          onError={() => setFailed(true)}
          onHttpError={() => setFailed(true)}
        />
      )}
      {loading && !failed && <ActivityIndicator style={styles.spin} size="large" color="#6C4DF6" />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F6F4FF', paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0 },
  web: { flex: 1, backgroundColor: '#F6F4FF' },
  spin: { position: 'absolute', top: '50%', alignSelf: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  title: { fontSize: 20, fontWeight: '700', color: '#1B1740' },
  msg: { textAlign: 'center', color: '#64608C' },
  btn: { backgroundColor: '#6C4DF6', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12 },
  btnText: { color: '#fff', fontWeight: '700' },
});
