package br.edu.senai.autenticai

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.content.res.Configuration
import android.graphics.PixelFormat
import android.graphics.Point
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.StateListDrawable
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.view.GestureDetector
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.WindowInsets
import android.view.WindowManager
import android.widget.ImageButton
import android.widget.ImageView
import kotlin.math.hypot
import kotlin.math.roundToInt

class OverlayService : Service() {
    private var button: ImageButton? = null
    private var trash: ImageView? = null
    private val windows by lazy { getSystemService(WindowManager::class.java) }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == "stop" || !Settings.canDrawOverlays(this)) {
            stopOverlay()
            return START_NOT_STICKY
        }
        if (button != null) return START_NOT_STICKY
        try {
            val notification = captureNotification(this, "Botão flutuante ativado", OverlayService::class.java, 41)
            if (Build.VERSION.SDK_INT >= 34) {
                startForeground(41, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
            } else startForeground(41, notification)
            val trigger = ImageButton(this).apply {
                setImageResource(R.mipmap.ic_launcher)
                scaleType = ImageView.ScaleType.CENTER_CROP
                setPadding(0, 0, 0, 0)
                background = circle(0xFF102E44.toInt())
                clipToOutline = true
                foreground = circle(0).apply {
                    setStroke(dp(1), 0xFF2DBBEF.toInt())
                }
                contentDescription = "Capturar tela com AutenticAI"
                setOnClickListener {
                    if (CaptureState.inProgress) return@setOnClickListener
                    CaptureState.pending = null
                    CaptureState.inProgress = true
                    try {
                        startActivity(Intent(this@OverlayService, CaptureActivity::class.java)
                            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                        visibility = View.INVISIBLE
                    } catch (_: Exception) {
                        CaptureState.inProgress = false
                        visibility = View.VISIBLE
                        android.widget.Toast.makeText(this@OverlayService, "Não foi possível abrir a autorização de captura.", android.widget.Toast.LENGTH_LONG).show()
                    }
                }
            }
            val params = overlayParams(dp(56), Gravity.TOP or Gravity.LEFT).apply {
                val area = usableSize()
                x = (area.x - width - dp(12)).coerceAtLeast(0)
                y = ((area.y - height) / 2).coerceAtLeast(0)
            }
            enableDrag(trigger, params)
            windows.addView(trigger, params)
            button = trigger
            instance = this
            statusListener?.invoke(true)
        } catch (_: Exception) {
            android.widget.Toast.makeText(this, "Não foi possível ativar o botão flutuante.", android.widget.Toast.LENGTH_LONG).show()
            stopSelf()
        }
        return START_NOT_STICKY
    }

    private fun dp(value: Int) = (value * resources.displayMetrics.density).roundToInt()

    private fun circle(color: Int) = GradientDrawable().apply {
        shape = GradientDrawable.OVAL
        setColor(color)
    }

    private fun overlayParams(size: Int, anchor: Int, extraFlags: Int = 0) = WindowManager.LayoutParams(
        size, size, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or extraFlags, PixelFormat.TRANSLUCENT,
    ).apply {
        gravity = anchor
        if (Build.VERSION.SDK_INT >= 30) {
            setFitInsetsTypes(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
        }
    }

    @Suppress("DEPRECATION")
    private fun usableSize(): Point = if (Build.VERSION.SDK_INT >= 30) {
        val metrics = windows.currentWindowMetrics
        val inset = metrics.windowInsets.getInsetsIgnoringVisibility(
            WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout(),
        )
        Point(metrics.bounds.width() - inset.left - inset.right, metrics.bounds.height() - inset.top - inset.bottom)
    } else Point().also { windows.defaultDisplay.getSize(it) }

    private fun moveButton(view: View, params: WindowManager.LayoutParams, x: Int, y: Int, area: Point) {
        params.x = x.coerceIn(0, (area.x - params.width).coerceAtLeast(0))
        params.y = y.coerceIn(0, (area.y - params.height).coerceAtLeast(0))
        windows.updateViewLayout(view, params)
    }

    private fun enableDrag(trigger: ImageButton, params: WindowManager.LayoutParams) {
        val slop = ViewConfiguration.get(this).scaledTouchSlop
        var dragging = false
        var moved = false
        var originX = 0
        var originY = 0
        var startX = 0f
        var startY = 0f
        var area = Point()
        val detector = GestureDetector(this, object : GestureDetector.SimpleOnGestureListener() {
            override fun onDown(event: MotionEvent) = true

            override fun onSingleTapUp(event: MotionEvent) = trigger.performClick()

            override fun onLongPress(event: MotionEvent) {
                if (!trigger.isAttachedToWindow || CaptureState.inProgress || !showTrash()) return
                dragging = true
                moved = false
                originX = params.x
                originY = params.y
                startX = event.rawX
                startY = event.rawY
                area = usableSize()
                trigger.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS)
                trigger.alpha = 0.85f
            }
        })
        trigger.setOnTouchListener { _, event ->
            detector.onTouchEvent(event)
            if (dragging) {
                when (event.actionMasked) {
                    MotionEvent.ACTION_MOVE -> {
                        val dx = event.rawX - startX
                        val dy = event.rawY - startY
                        moved = moved || hypot(dx, dy) > slop
                        moveButton(trigger, params, originX + dx.roundToInt(), originY + dy.roundToInt(), area)
                        trash?.isSelected = moved && isOverTrash(event)
                    }
                    MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL, MotionEvent.ACTION_POINTER_DOWN -> {
                        val remove = event.actionMasked == MotionEvent.ACTION_UP && moved && isOverTrash(event)
                        dragging = false
                        trigger.alpha = 1f
                        hideTrash()
                        if (remove) stopOverlay()
                    }
                }
            }
            true
        }
    }

    private fun showTrash(): Boolean {
        val target = ImageView(this).apply {
            setImageResource(R.drawable.overlay_trash)
            scaleType = ImageView.ScaleType.CENTER
            background = StateListDrawable().apply {
                addState(intArrayOf(android.R.attr.state_selected), circle(0xFFD51F3D.toInt()).apply {
                    setStroke(dp(3), 0xFFFFB3BF.toInt())
                })
                addState(intArrayOf(), circle(0xFFAC1931.toInt()))
            }
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
        }
        val params = overlayParams(dp(72), Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL,
            WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE).apply { y = dp(24) }
        return try {
            windows.addView(target, params)
            trash = target
            true
        } catch (_: WindowManager.BadTokenException) {
            false
        } catch (_: SecurityException) {
            false
        }
    }

    private fun isOverTrash(event: MotionEvent): Boolean {
        val target = trash ?: return false
        val location = IntArray(2)
        target.getLocationOnScreen(location)
        val radius = target.width / 2f
        return hypot(event.rawX - location[0] - radius, event.rawY - location[1] - radius) <= radius
    }

    private fun hideTrash() {
        trash?.let { windows.removeView(it) }
        trash = null
    }

    private fun stopOverlay() {
        stopService(Intent(this, CaptureService::class.java))
        CaptureState.pending = null
        stopSelf()
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        val trigger = button ?: return
        val params = trigger.layoutParams as WindowManager.LayoutParams
        moveButton(trigger, params, params.x, params.y, usableSize())
    }

    override fun onDestroy() {
        hideTrash()
        button?.let { windows.removeView(it) }
        button = null
        if (instance === this) {
            instance = null
            statusListener?.invoke(false)
        }
        CaptureState.inProgress = false
        super.onDestroy()
    }

    companion object {
        private var instance: OverlayService? = null
        val active: Boolean get() = instance != null
        var statusListener: ((Boolean) -> Unit)? = null
        fun restoreButton() { instance?.button?.visibility = View.VISIBLE }
    }
}

internal fun captureNotification(service: Service, description: String, target: Class<*>, id: Int): Notification {
    val manager = service.getSystemService(NotificationManager::class.java)
    val channel = "autenticai_status"
    manager.createNotificationChannel(NotificationChannel(channel, "Captura do AutenticAI", NotificationManager.IMPORTANCE_LOW))
    val open = PendingIntent.getActivity(service, id, Intent(service, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
    val stop = PendingIntent.getService(service, id, Intent(service, target).setAction("stop"), PendingIntent.FLAG_IMMUTABLE)
    return Notification.Builder(service, channel)
        .setSmallIcon(android.R.drawable.ic_menu_camera)
        .setContentTitle("AutenticAI")
        .setContentText(description)
        .setContentIntent(open)
        .addAction(Notification.Action.Builder(null, "Parar", stop).build())
        .setOngoing(true)
        .build()
}
