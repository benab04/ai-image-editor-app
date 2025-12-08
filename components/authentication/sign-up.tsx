import { useSignUp } from '@clerk/clerk-expo'
import { useRouter } from 'expo-router'
import * as React from 'react'
import { ActivityIndicator, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'

type Props = {
  onOpenSignIn?: () => void
  onSignUpSuccess?: () => void
}

export default function SignUpScreen({ onOpenSignIn, onSignUpSuccess }: Props) {
  const { isLoaded, signUp, setActive } = useSignUp()
  const router = useRouter()

  const [emailAddress, setEmailAddress] = React.useState('')
  const [username, setUsername] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [pendingVerification, setPendingVerification] = React.useState(false)
  const [code, setCode] = React.useState('')
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  // Handle submission of sign-up form
  const onSignUpPress = async () => {
    if (!isLoaded) return
    setError(null)
    // client-side username validation
    if (!username || username.trim().length < 3) {
      setError('Username must be at least 3 characters')
      return
    }
    setLoading(true)
    try {
      await signUp.create({
        emailAddress,
        password,
        username,
      })

      await signUp.prepareEmailAddressVerification({ strategy: 'email_code' })
      setPendingVerification(true)
    } catch (err) {
      console.error(JSON.stringify(err, null, 2))
      const msg = (err as any)?.message || (err as any)?.toString() || 'Failed to sign up. Please try again.'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  // Handle submission of verification form
  const onVerifyPress = async () => {
    if (!isLoaded) return
    setLoading(true)
    try {
      const signUpAttempt = await signUp.attemptEmailAddressVerification({ code })
      if (signUpAttempt.status === 'complete') {
        await setActive({ session: signUpAttempt.createdSessionId })
        if (onSignUpSuccess) {
          onSignUpSuccess()
        } else {
          router.replace('/')
        }
      } else {
        console.error(JSON.stringify(signUpAttempt, null, 2))
      }
    } catch (err) {
      console.error(JSON.stringify(err, null, 2))
      const msg = (err as any)?.message || (err as any)?.toString() || 'Failed to verify. Please try again.'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  if (pendingVerification) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Verify your email</Text>
        <TextInput
          style={styles.input}
          value={code}
          placeholder="Enter verification code"
          placeholderTextColor="#777"
          onChangeText={setCode}
          keyboardType="numeric"
        />
        <TouchableOpacity style={styles.primaryButton} onPress={onVerifyPress} disabled={loading || !code}>
          {loading ? <ActivityIndicator color="#000" /> : <Text style={styles.primaryButtonText}>Verify</Text>}
        </TouchableOpacity>
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Create an account</Text>

      <TextInput
        style={styles.input}
        autoCapitalize="none"
        value={username}
        placeholder="Username"
        placeholderTextColor="#777"
        onChangeText={setUsername}
        autoComplete="username"
      />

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

      <TouchableOpacity style={styles.primaryButton} onPress={onSignUpPress} disabled={loading || !username || !emailAddress || !password}>
        {loading ? <ActivityIndicator color="#000" /> : <Text style={styles.primaryButtonText}>Continue</Text>}
      </TouchableOpacity>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <View style={styles.row}>
        <Text style={styles.muted}>Already have an account?</Text>
        <TouchableOpacity onPress={() => {
          if (onOpenSignIn) return onOpenSignIn()
          // No dedicated app route for sign-in; fall back to home.
          router.replace('/')
        }}>
          <Text style={styles.link}> Sign in</Text>
        </TouchableOpacity>
      </View>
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
    fontSize: 18,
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