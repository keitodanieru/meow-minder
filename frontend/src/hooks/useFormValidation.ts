import { useState, useCallback, useEffect } from 'react';
import { ValidationResult, ValidationError } from '../utils/validation';

export interface FormField {
  value: any;
  error?: string;
  touched: boolean;
  dirty: boolean;
}

export interface FormState<T> {
  fields: Record<keyof T, FormField>;
  isValid: boolean;
  isSubmitting: boolean;
  hasErrors: boolean;
  isDirty: boolean;
}

export interface UseFormValidationOptions<T> {
  initialValues: T;
  validate: (values: T) => ValidationResult;
  validateOnChange?: boolean;
  validateOnBlur?: boolean;
  debounceMs?: number;
}

export const useFormValidation = <T extends Record<string, any>>({
  initialValues,
  validate,
  validateOnChange = true,
  validateOnBlur = true,
  debounceMs = 300
}: UseFormValidationOptions<T>) => {
  // Initialize form state
  const [formState, setFormState] = useState<FormState<T>>(() => {
    const fields = {} as Record<keyof T, FormField>;
    
    Object.keys(initialValues).forEach(key => {
      fields[key as keyof T] = {
        value: initialValues[key as keyof T],
        touched: false,
        dirty: false
      };
    });

    return {
      fields,
      isValid: true,
      isSubmitting: false,
      hasErrors: false,
      isDirty: false
    };
  });

  // Debounced validation
  const [validationTimeout, setValidationTimeout] = useState<NodeJS.Timeout | null>(null);

  // Get current form values
  const getValues = useCallback((): T => {
    const values = {} as T;
    Object.keys(formState.fields).forEach(key => {
      values[key as keyof T] = formState.fields[key as keyof T].value;
    });
    return values;
  }, [formState.fields]);

  // Validate form and update errors
  const validateForm = useCallback((values: T) => {
    const validationResult = validate(values);
    
    setFormState(prev => {
      const newFields = { ...prev.fields };
      
      // Clear all existing errors
      Object.keys(newFields).forEach(key => {
        delete newFields[key as keyof T].error;
      });
      
      // Set new errors
      validationResult.errors.forEach((error: ValidationError) => {
        const fieldKey = error.field as keyof T;
        if (newFields[fieldKey]) {
          newFields[fieldKey] = {
            ...newFields[fieldKey],
            error: error.message
          };
        }
      });

      return {
        ...prev,
        fields: newFields,
        isValid: validationResult.isValid,
        hasErrors: validationResult.errors.length > 0
      };
    });

    return validationResult;
  }, [validate]);

  // Debounced validation
  const debouncedValidate = useCallback((values: T) => {
    if (validationTimeout) {
      clearTimeout(validationTimeout);
    }

    const timeout = setTimeout(() => {
      validateForm(values);
    }, debounceMs);

    setValidationTimeout(timeout);
  }, [validateForm, debounceMs, validationTimeout]);

  // Set field value
  const setFieldValue = useCallback((field: keyof T, value: any) => {
    setFormState(prev => {
      const newFields = {
        ...prev.fields,
        [field]: {
          ...prev.fields[field],
          value,
          dirty: true
        }
      };

      const newState = {
        ...prev,
        fields: newFields,
        isDirty: true
      };

      // Validate on change if enabled
      if (validateOnChange) {
        const values = {} as T;
        Object.keys(newFields).forEach(key => {
          values[key as keyof T] = newFields[key as keyof T].value;
        });
        
        // Use debounced validation for real-time feedback
        debouncedValidate(values);
      }

      return newState;
    });
  }, [validateOnChange, debouncedValidate]);

  // Set field touched
  const setFieldTouched = useCallback((field: keyof T, touched: boolean = true) => {
    setFormState(prev => {
      const newFields = {
        ...prev.fields,
        [field]: {
          ...prev.fields[field],
          touched
        }
      };

      const newState = {
        ...prev,
        fields: newFields
      };

      // Validate on blur if enabled and field is touched
      if (validateOnBlur && touched) {
        const values = {} as T;
        Object.keys(newFields).forEach(key => {
          values[key as keyof T] = newFields[key as keyof T].value;
        });
        
        validateForm(values);
      }

      return newState;
    });
  }, [validateOnBlur, validateForm]);

  // Set multiple field values
  const setValues = useCallback((values: Partial<T>) => {
    setFormState(prev => {
      const newFields = { ...prev.fields };
      
      Object.keys(values).forEach(key => {
        const fieldKey = key as keyof T;
        if (newFields[fieldKey]) {
          newFields[fieldKey] = {
            ...newFields[fieldKey],
            value: values[fieldKey],
            dirty: true
          };
        }
      });

      return {
        ...prev,
        fields: newFields,
        isDirty: true
      };
    });
  }, []);

  // Reset form to initial values
  const resetForm = useCallback(() => {
    const fields = {} as Record<keyof T, FormField>;
    
    Object.keys(initialValues).forEach(key => {
      fields[key as keyof T] = {
        value: initialValues[key as keyof T],
        touched: false,
        dirty: false
      };
    });

    setFormState({
      fields,
      isValid: true,
      isSubmitting: false,
      hasErrors: false,
      isDirty: false
    });

    // Clear any pending validation
    if (validationTimeout) {
      clearTimeout(validationTimeout);
      setValidationTimeout(null);
    }
  }, [initialValues, validationTimeout]);

  // Set submitting state
  const setSubmitting = useCallback((isSubmitting: boolean) => {
    setFormState(prev => ({
      ...prev,
      isSubmitting
    }));
  }, []);

  // Submit handler
  const handleSubmit = useCallback((onSubmit: (values: T) => void | Promise<void>) => {
    return async (e?: React.FormEvent) => {
      if (e) {
        e.preventDefault();
      }

      // Mark all fields as touched
      setFormState(prev => {
        const newFields = { ...prev.fields };
        Object.keys(newFields).forEach(key => {
          newFields[key as keyof T] = {
            ...newFields[key as keyof T],
            touched: true
          };
        });
        return {
          ...prev,
          fields: newFields
        };
      });

      const values = getValues();
      const validationResult = validateForm(values);

      if (validationResult.isValid) {
        setSubmitting(true);
        try {
          await onSubmit(values);
        } finally {
          setSubmitting(false);
        }
      }
    };
  }, [getValues, validateForm, setSubmitting]);

  // Get field props for easy integration with form inputs
  const getFieldProps = useCallback((field: keyof T) => {
    const fieldState = formState.fields[field];
    
    return {
      value: fieldState?.value ?? '',
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        setFieldValue(field, e.target.value);
      },
      onBlur: () => {
        setFieldTouched(field, true);
      },
      error: fieldState?.touched ? fieldState?.error : undefined,
      hasError: Boolean(fieldState?.touched && fieldState?.error)
    };
  }, [formState.fields, setFieldValue, setFieldTouched]);

  // Get field error (only if touched)
  const getFieldError = useCallback((field: keyof T): string | undefined => {
    const fieldState = formState.fields[field];
    return fieldState?.touched ? fieldState?.error : undefined;
  }, [formState.fields]);

  // Check if field has error (only if touched)
  const hasFieldError = useCallback((field: keyof T): boolean => {
    return Boolean(getFieldError(field));
  }, [getFieldError]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (validationTimeout) {
        clearTimeout(validationTimeout);
      }
    };
  }, [validationTimeout]);

  return {
    // State
    values: getValues(),
    errors: formState.fields,
    isValid: formState.isValid,
    isSubmitting: formState.isSubmitting,
    hasErrors: formState.hasErrors,
    isDirty: formState.isDirty,
    
    // Actions
    setFieldValue,
    setFieldTouched,
    setValues,
    resetForm,
    setSubmitting,
    handleSubmit,
    
    // Helpers
    getFieldProps,
    getFieldError,
    hasFieldError,
    validateForm: () => validateForm(getValues())
  };
};