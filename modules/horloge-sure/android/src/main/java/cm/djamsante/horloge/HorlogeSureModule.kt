package cm.djamsante.horloge

import android.os.SystemClock
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Temps écoulé depuis le démarrage du téléphone, veille comprise, et numéro de ce démarrage.
 * Aucun des deux ne change quand on règle l'heure. Aucune permission, rien n'est envoyé.
 */
class HorlogeSureModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("HorlogeSure")

    Function("releve") {
      val resolver = appContext.reactContext?.contentResolver
      // -1 si le système ne donne pas le numéro : le recul du temps écoulé signale alors le redémarrage.
      val demarrage = resolver?.let { Settings.Global.getInt(it, Settings.Global.BOOT_COUNT, -1) } ?: -1
      mapOf(
        "demarrage" to demarrage,
        "ecoule" to SystemClock.elapsedRealtime().toDouble()
      )
    }
  }
}
