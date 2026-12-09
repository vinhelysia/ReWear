from django import forms
from django.contrib.auth import get_user_model
from django.contrib.auth.forms import UserCreationForm
from django.utils import timezone

from .flows import normalize_size
from .models import Donation, Need, Profile


class RegisterForm(UserCreationForm):
    full_name = forms.CharField(max_length=80)
    role = forms.ChoiceField(choices=Profile.Role.choices)

    class Meta(UserCreationForm.Meta):
        model = get_user_model()
        fields = ("username",)

    def save(self, commit=True):
        user = super().save(commit=commit)
        Profile.objects.create(user=user, role=self.cleaned_data["role"], full_name=self.cleaned_data["full_name"])
        return user


class ItemForm(forms.ModelForm):
    request_id = forms.UUIDField()
    quantity = forms.IntegerField(min_value=1, max_value=999)

    def clean_size(self):
        size = normalize_size(self.cleaned_data["size"])
        if not size:
            raise forms.ValidationError("Nhập cỡ.")
        return size


class DonationForm(ItemForm):
    class Meta:
        model = Donation
        fields = ("category", "size", "condition", "quantity", "note")


class NeedForm(ItemForm):
    class Meta:
        model = Need
        fields = ("category", "size", "quantity", "note")


class ReasonForm(forms.Form):
    reason = forms.CharField(max_length=200)


class ScheduleForm(forms.Form):
    when = forms.DateTimeField(input_formats=["%Y-%m-%dT%H:%M"])
    location = forms.CharField(max_length=120)

    def clean_when(self):
        when = self.cleaned_data["when"]
        if when <= timezone.now():
            raise forms.ValidationError("Chọn thời điểm trong tương lai.")
        return when
