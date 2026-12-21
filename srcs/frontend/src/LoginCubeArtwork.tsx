import singleCubeSvg from './assets/login-single-cube.svg?raw'
import stackedCubesSvg from './assets/login-stacked-cubes.svg?raw'

type LoginCubeArtworkProps = {
  variant: 'single' | 'stacked'
}

export function LoginCubeArtwork({ variant }: LoginCubeArtworkProps) {
  const source = variant === 'single' ? singleCubeSvg : stackedCubesSvg
  const svg = source
    .replaceAll('#ff2d95', 'var(--primary)')
    .replaceAll('#20ddf5', 'var(--secondary)')
    .replace('<svg ', '<svg class="login-challenge-render" ')

  return <span className="login-cube-artwork" dangerouslySetInnerHTML={{ __html: svg }} />
}
