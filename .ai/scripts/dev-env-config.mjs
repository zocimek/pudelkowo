const ordinaryActions = ['up', 'migrate', 'stop']

export function readDeveloperAction([action, value, ...extra]) {
  const valid = ordinaryActions.includes(action)
    ? value === undefined
    : action === 'down-to'
      ? /^[1-9][0-9]*$/.test(value ?? '')
      : action === 'reset' && value === '--discard-local-data'
  if (extra.length || !valid)
    throw new Error(
      'Usage: dev-env.mjs up | migrate | down-to REVISION | stop | reset --discard-local-data',
    )
  return { action, value }
}

export function readCheckoutPassword(contents, path) {
  const password = contents.trim()
  if (!/^[a-f0-9]{48}$/.test(password))
    throw new Error(
      'Invalid local password in ' +
        path +
        '. Restore the original checkout credentials.',
    )
  return password
}

export function ownsDeveloperVolume(labels, project) {
  return (
    labels?.['com.docker.compose.project'] === project &&
    labels['com.docker.compose.volume'] === 'postgres-data'
  )
}

export function ownsDeveloperContainer(instance, project, checkout, volume) {
  const labels = instance.Config.Labels
  return (
    labels?.['com.docker.compose.project'] === project &&
    labels['com.docker.compose.service'] === 'postgres' &&
    labels['com.docker.compose.project.working_dir'] === checkout &&
    instance.Mounts.some(
      (mount) =>
        mount.Name === volume && mount.Destination === '/var/lib/postgresql',
    )
  )
}

export function readDeveloperPostgresAddress(address) {
  const match = /^127\.0\.0\.1:([1-9]\d{0,4})$/.exec(address)
  if (!match || Number(match[1]) > 65535)
    throw new Error('Developer PostgreSQL is missing an IPv4 loopback port.')
  return address
}
