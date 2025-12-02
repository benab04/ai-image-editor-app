import { useClerk } from '@clerk/clerk-expo'
import Ionicons from '@expo/vector-icons/Ionicons'
// router navigation removed — sign out will not redirect
import React from 'react'
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native'

type Props = {
  onSignOut?: () => void
}

export const SignOutButton = ({ onSignOut }: Props) => {
  const { signOut } = useClerk()
  // no router: do not redirect after sign-out
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const handleSignOut = async () => {
    setError(null)
    setLoading(true)
    try {
      await signOut()
      // notify parent that sign-out completed so they can hide UI
      if (onSignOut) {
        try {
          onSignOut()
        } catch (e) {
          // ignore callback errors
        }
      }
    } catch (err) {
      console.error(JSON.stringify(err, null, 2))
      const msg = (err as any)?.message || (err as any)?.toString() || 'Failed to sign out. Please try again.'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <TouchableOpacity onPress={handleSignOut} activeOpacity={0.85} style={styles.touchable}>
      <View style={styles.container}>
        {loading ? (
          <ActivityIndicator size="small" color="#31a8ff" />
        ) : (
          <>
            <Ionicons name="log-out-outline" size={18} color="#31a8ff" />
            <Text style={styles.text}>Sign out</Text>
          </>
        )}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0b0b0d',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: 'rgba(49,168,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 3,
  },
  text: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 15,
    marginLeft: 8,
  },
  touchable: {
    alignSelf: 'stretch',
  },
  errorText: {
    color: 'red',
    marginTop: 8,
    textAlign: 'center',
  },
})