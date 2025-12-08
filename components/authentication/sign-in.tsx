import { useSignIn } from '@clerk/clerk-expo'
import { useRouter } from 'expo-router'
import React from 'react'
import { ActivityIndicator, Animated, Modal, Platform, Pressable, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import SignUpScreen from './sign-up'

export default function SignInPage() {
  const { signIn, setActive, isLoaded } = useSignIn()
  const router = useRouter()

  const [emailAddress, setEmailAddress] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [loading, setLoading] = React.useState(false)
  const [showSignUp, setShowSignUp] = React.useState(false)
  const translateY = React.useRef(new Animated.Value(0)).current
  const [error, setError] = React.useState<string | null>(null)

  // Handle the submission of the sign-in form
  const onSignInPress = async () => {
    if (!isLoaded) return

    setError(null)
    setLoading(true)
    try {
      const signInAttempt = await signIn.create({
        identifier: emailAddress,
        password,
      })

      if (signInAttempt.status === 'complete') {
        await setActive({ session: signInAttempt.createdSessionId })
        // Do not navigate. Parent (Home) listens for isSignedIn and will
        // close any open popups/modals. Keep this component modal-agnostic.
      } else {
        console.error(JSON.stringify(signInAttempt, null, 2))
        setError('Sign-in requires additional verification. Please check your email for a code.')
      }
    } catch (err) {
      console.error(JSON.stringify(err, null, 2))
      // Try to extract a friendly message
      const msg = (err as any)?.message || (err as any)?.toString() || 'Failed to sign in. Please try again.'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Welcome back</Text>

      <TextInput
        style={styles.input}
        autoCapitalize="none"
        value={emailAddress}
        placeholder="Email address"
        placeholderTextColor="#777"
        onChangeText={setEmailAddress}
        keyboardType="email-address"
        autoComplete="email"
      />

      <TextInput
        style={styles.input}
        value={password}
        placeholder="Password"
        placeholderTextColor="#777"
        secureTextEntry={true}
        onChangeText={setPassword}
        autoComplete="password"
      />

      <TouchableOpacity style={styles.primaryButton} onPress={onSignInPress} disabled={loading || !emailAddress || !password}>
        {loading ? (
          <ActivityIndicator color="#000" />
        ) : (
          <Text style={styles.primaryButtonText}>Continue</Text>
        )}
      </TouchableOpacity>

      <Animated.View style={{ transform: [{ translateY }] }}>
        <View style={styles.row}>
          <Text style={styles.muted}>Don't have an account?</Text>
          <TouchableOpacity onPress={() => {
            // animate sign-in down, then show sign-up
            Animated.timing(translateY, { toValue: 260, duration: 220, useNativeDriver: true }).start(() => {
              setShowSignUp(true)
            })
          }}>
            <Text style={styles.link}> Sign up</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>

      <Modal visible={showSignUp} transparent animationType="slide" onRequestClose={() => {
        setShowSignUp(false)
        Animated.timing(translateY, { toValue: 0, duration: 200, useNativeDriver: true }).start()
      }}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 }}>
          <View style={{ backgroundColor: '#000', borderRadius: 12, padding: 16 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: '#fff', fontSize: 18, fontWeight: '700' }}>Sign up</Text>
              <Pressable onPress={() => {
                setShowSignUp(false)
                Animated.timing(translateY, { toValue: 0, duration: 200, useNativeDriver: true }).start()
              }} style={{ padding: 6 }}>
                <Text style={{ color: '#fff', fontSize: 18 }}>✕</Text>
              </Pressable>
            </View>
            <View style={{ marginTop: 12 }}>
              <SignUpScreen
                onOpenSignIn={() => {
                  // close sign-up modal and slide sign-in back up
                  setShowSignUp(false)
                  Animated.timing(translateY, { toValue: 0, duration: 240, useNativeDriver: true }).start()
                }}
                onSignUpSuccess={() => {
                  // close modal and reset sign-in position on successful sign-up
                  setShowSignUp(false)
                  Animated.timing(translateY, { toValue: 0, duration: 220, useNativeDriver: true }).start()
                }}
              />
            </View>
          </View>
        </View>
      </Modal>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'transparent',
    paddingVertical: 8,
  },
  title: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 12,
  },
  input: {
    backgroundColor: '#0f0f0f',
    color: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    ...(Platform.OS === 'web' && {
      outlineStyle: 'none' as any,
      outlineWidth: 0,
    }),
  },
  primaryButton: {
    backgroundColor: '#31a8ff',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  primaryButtonText: {
    color: '#000',
    fontWeight: '700',
    fontSize: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  link: {
    color: '#31a8ff',
    fontWeight: '600',
  },
  muted: {
    color: '#999',
  },
  errorText: {
    color: 'red',
    marginTop: 10,
  },
})